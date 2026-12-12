package api

import (
	"context"
	"fmt"
	"net/http"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Maximum length of a request's raw input or a message (matches the db check constraints).
const maxRequestInputLength = 100000

var (
	requestSources  = []string{"web", "slack", "teams", "cli", "api"}
	requestModes    = []string{models.RequestModeQuick, models.RequestModeChat, models.RequestModeTranscript}
	requestStatuses = []string{
		models.RequestStatusDrafting, models.RequestStatusNeedsReview, models.RequestStatusReady,
		models.RequestStatusSent, models.RequestStatusDiscarded,
	}
)

// Escapes the wildcard characters of a LIKE pattern (used with ESCAPE '\').
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// Request Models

type createRequestRequest struct {
	Mode     string  `json:"mode"`
	RawInput string  `json:"raw_input"`
	Source   string  `json:"source"`
	Title    *string `json:"title"`
}

// title can be set to null to clear it. status can only be set to "discarded".
type updateRequestRequest struct {
	Title  optional[string] `json:"title"`
	Status *string          `json:"status"`
}

type createRequestMessageRequest struct {
	Content string `json:"content"`
}

// Queries

// Selects requests together with the requester's profile and the number of tickets.
// The requester is null if the user has since been deleted.
const requestDTOQuery = `
	SELECT r.id::text, r.organisation_id::text, r.requester_id::text, r.source, r.mode, r.raw_input,
		r.title, r.status, r.created_at, r.updated_at,
		up.id::text, COALESCE(up.first_name, ''), COALESCE(up.last_name, ''), COALESCE(up.avatar_url, ''),
		(SELECT count(*) FROM public.tickets t WHERE t.request_id = r.id)::int AS ticket_count
	FROM public.requests r
	LEFT JOIN public.user_profiles up ON up.id = r.requester_id`

func scanRequestDTO(row pgx.Row) (models.RequestDTO, error) {
	var (
		req         models.RequestDTO
		requesterID *string
		requester   models.RequestRequester
	)
	err := row.Scan(&req.ID, &req.OrganisationID, &req.RequesterID, &req.Source, &req.Mode, &req.RawInput,
		&req.Title, &req.Status, &req.CreatedAt, &req.UpdatedAt,
		&requesterID, &requester.FirstName, &requester.LastName, &requester.AvatarURL,
		&req.TicketCount)
	if err == nil && requesterID != nil {
		requester.ID = *requesterID
		req.Requester = &requester
	}
	return req, err
}

// Returns one request of an organisation. pgx.ErrNoRows if it doesn't exist in this organisation.
func fetchRequestDTO(ctx context.Context, q db.Querier, orgID, requestID string) (models.RequestDTO, error) {
	// $1 - Request ID
	// $2 - Organisation ID
	return scanRequestDTO(q.QueryRow(ctx, requestDTOQuery+` WHERE r.id = $1 AND r.organisation_id = $2`, requestID, orgID))
}

// Reads the request in the URL, responding with 404 if it isn't in this organisation.
func requireRequest(w http.ResponseWriter, r *http.Request, q db.Querier, orgID string) (models.RequestDTO, bool) {
	requestID := r.PathValue("requestID")
	if !isUUID(requestID) {
		util.ErrorResponse(w, http.StatusNotFound, "request not found")
		return models.RequestDTO{}, false
	}

	req, err := fetchRequestDTO(r.Context(), q, orgID, requestID)
	if err != nil {
		if isNoRows(err) {
			util.ErrorResponse(w, http.StatusNotFound, "request not found")
			return models.RequestDTO{}, false
		}
		dbError(w, "FETCH REQUEST", err)
		return models.RequestDTO{}, false
	}
	return req, true
}

const requestMessageColumns = `id::text, request_id::text, role, content, created_at`

func scanRequestMessage(row pgx.Row) (models.RequestMessage, error) {
	var msg models.RequestMessage
	err := row.Scan(&msg.ID, &msg.RequestID, &msg.Role, &msg.Content, &msg.CreatedAt)
	return msg, err
}

// Handlers

// Returns the requests of an organisation, newest first.
// ?status=a,b filters by status. ?mine=1 only returns the authenticated user's requests.
// ?q=text only returns requests whose title or raw input contains the text (case-insensitive).
func handleListRequests(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		// Build WHERE clause from query params.
		// $1 - Organisation ID
		where := []string{"r.organisation_id = $1"}
		args := []any{orgID}

		if raw := r.URL.Query().Get("status"); raw != "" {
			statuses := strings.Split(raw, ",")
			for _, s := range statuses {
				if !oneOf(s, requestStatuses...) {
					util.ValidationResponse(w, map[string]string{"status": "unknown status: " + s})
					return
				}
			}
			args = append(args, statuses)
			where = append(where, fmt.Sprintf("r.status = ANY($%d)", len(args)))
		}
		if r.URL.Query().Get("mine") == "1" {
			args = append(args, m.UserID)
			where = append(where, fmt.Sprintf("r.requester_id = $%d", len(args)))
		}
		if search := strings.TrimSpace(r.URL.Query().Get("q")); search != "" {
			// A plain substring match: % and _ in what was typed are matched literally.
			args = append(args, "%"+likeEscaper.Replace(search)+"%")
			n := len(args)
			where = append(where, fmt.Sprintf(`(r.title ILIKE $%d ESCAPE '\' OR r.raw_input ILIKE $%d ESCAPE '\')`, n, n))
		}

		rows, err := q.Query(r.Context(), requestDTOQuery+`
			WHERE `+strings.Join(where, " AND ")+`
			ORDER BY r.created_at DESC
			LIMIT 200
		`, args...)
		if err != nil {
			dbError(w, "LIST REQUESTS", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Initialised as an empty array so the client receives [] rather than null.
		requests := make([]models.RequestDTO, 0)
		for rows.Next() {
			req, err := scanRequestDTO(rows)
			if err != nil {
				dbError(w, "LIST REQUESTS", err)
				return
			}
			requests = append(requests, req)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "LIST REQUESTS", err)
			return
		}

		// Send requests to client.
		util.JSONResponse(w, http.StatusOK, requests)
	}
}

// Creates a request from the authenticated user. Any member.
// In chat mode the raw input is also stored as the first message of the thread.
// NOTE: nothing drafts tickets yet. The request is stored with status "drafting" and stays
// there until a ticket is added by hand (its status then follows its tickets, see syncRequestStatus).
func handleCreateRequest(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		// Decode and validate request body.
		var body createRequestRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		if body.Source == "" {
			body.Source = "web"
		}

		fields := map[string]string{}
		if !oneOf(body.Mode, requestModes...) {
			fields["mode"] = "must be one of quick, chat, transcript"
		}
		if !oneOf(body.Source, requestSources...) {
			fields["source"] = "must be one of web, slack, teams, cli, api"
		}
		if strings.TrimSpace(body.RawInput) == "" {
			fields["raw_input"] = "required"
		} else if len([]rune(body.RawInput)) > maxRequestInputLength {
			fields["raw_input"] = "must be 100000 characters or fewer"
		}

		// An empty title is stored as NULL.
		var title *string
		if body.Title != nil {
			if t := strings.TrimSpace(*body.Title); t != "" {
				if len([]rune(t)) > 200 {
					fields["title"] = "must be 200 characters or fewer"
				}
				title = &t
			}
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "CREATE REQUEST", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Insert new request into db.
		// $1 - Organisation ID
		// $2 - Authenticated User's ID
		// $3 - Source
		// $4 - Mode
		// $5 - Raw input
		// $6 - Title (optional)
		var requestID string
		err = tx.QueryRow(r.Context(), `
			INSERT INTO public.requests (organisation_id, requester_id, source, mode, raw_input, title)
			VALUES ($1, $2, $3, $4, $5, $6)
			RETURNING id::text
		`, orgID, m.UserID, body.Source, body.Mode, body.RawInput, title).Scan(&requestID)
		if err != nil {
			dbError(w, "CREATE REQUEST", err)
			return
		}

		// A chat starts with what the user said.
		if body.Mode == models.RequestModeChat {
			if _, err := tx.Exec(r.Context(), `
				INSERT INTO public.request_messages (request_id, role, content)
				VALUES ($1, 'user', $2)
			`, requestID, body.RawInput); err != nil {
				dbError(w, "CREATE REQUEST", err)
				return
			}
		}

		// Read the request back with its requester.
		req, err := fetchRequestDTO(r.Context(), tx, orgID, requestID)
		if err != nil {
			dbError(w, "CREATE REQUEST", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "CREATE REQUEST", err)
			return
		}

		// Send created request to client.
		util.JSONResponse(w, http.StatusCreated, req)
	}
}

// Returns a request with its coaching thread and its tickets.
func handleFetchRequest(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		req, ok := requireRequest(w, r, q, orgID)
		if !ok {
			return
		}

		// Messages, oldest first.
		// $1 - Request ID
		messages := make([]models.RequestMessage, 0)
		rows, err := q.Query(r.Context(), `
			SELECT `+requestMessageColumns+`
			FROM public.request_messages
			WHERE request_id = $1
			ORDER BY created_at, id
			LIMIT 200
		`, req.ID)
		if err != nil {
			dbError(w, "FETCH REQUEST", err)
			return
		}
		for rows.Next() {
			msg, err := scanRequestMessage(rows)
			if err != nil {
				rows.Close()
				dbError(w, "FETCH REQUEST", err)
				return
			}
			messages = append(messages, msg)
		}
		// Rows must be closed before the next query when running inside a transaction.
		rows.Close()
		if err := rows.Err(); err != nil {
			dbError(w, "FETCH REQUEST", err)
			return
		}

		// Tickets, in the order they were drafted.
		// $1 - Request ID
		// $2 - Organisation ID
		tickets, err := queryTickets(r.Context(), q, `
			WHERE t.request_id = $1 AND t.organisation_id = $2
			ORDER BY t.created_at, t.id
			LIMIT 200
		`, req.ID, orgID)
		if err != nil {
			dbError(w, "FETCH REQUEST", err)
			return
		}

		// Send request to client.
		util.JSONResponse(w, http.StatusOK, models.RequestDetailDTO{
			RequestDTO: req,
			Messages:   messages,
			Tickets:    tickets,
		})
	}
}

// Updates the title of a request, or discards it. The requester, owners and admins only.
func handleUpdateRequest(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		req, ok := requireRequest(w, r, q, orgID)
		if !ok {
			return
		}

		// Only the requester or an owner/admin can change a request.
		isRequester := req.RequesterID != nil && *req.RequesterID == m.UserID
		if !isRequester && !requireRole(w, m, adminRoles...) {
			return
		}

		// Decode request body.
		var body updateRequestRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Validate and collect the fields that were provided.
		sets := &updateSet{}
		fields := map[string]string{}
		if body.Title.Set {
			// A null or empty title is stored as NULL.
			var title *string
			if body.Title.Value != nil {
				if t := strings.TrimSpace(*body.Title.Value); t != "" {
					if len([]rune(t)) > 200 {
						fields["title"] = "must be 200 characters or fewer"
					}
					title = &t
				}
			}
			sets.add("title", title)
		}
		if body.Status != nil {
			// Every other status is set by booth as tickets move.
			if *body.Status != models.RequestStatusDiscarded {
				fields["status"] = "can only be set to discarded"
			}
			sets.add("status", *body.Status)
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// A request whose tickets have been sent can't be discarded.
		if body.Status != nil && req.Status == models.RequestStatusSent {
			util.ErrorResponse(w, http.StatusConflict, "a sent request can't be discarded")
			return
		}

		// Update request in db.
		// $1 - Request ID
		// $2 - Organisation ID
		query, args := buildUpdate("public.requests", sets, "id = $1 AND organisation_id = $2", req.ID, orgID)
		if _, err := q.Exec(r.Context(), query, args...); err != nil {
			dbError(w, "UPDATE REQUEST", err)
			return
		}

		// Read the request back and send it to client.
		updated, err := fetchRequestDTO(r.Context(), q, orgID, req.ID)
		if err != nil {
			dbError(w, "UPDATE REQUEST", err)
			return
		}
		util.JSONResponse(w, http.StatusOK, updated)
	}
}

// Adds a message from the authenticated user to the coaching thread of a request.
// NOTE: nothing replies yet. The message is stored and returned.
func handleCreateRequestMessage(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		req, ok := requireRequest(w, r, q, orgID)
		if !ok {
			return
		}

		// Decode and validate request body.
		var body createRequestMessageRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		if strings.TrimSpace(body.Content) == "" {
			util.ValidationResponse(w, map[string]string{"content": "required"})
			return
		}
		if len([]rune(body.Content)) > maxRequestInputLength {
			util.ValidationResponse(w, map[string]string{"content": "must be 100000 characters or fewer"})
			return
		}

		// A discarded request is closed.
		if req.Status == models.RequestStatusDiscarded {
			util.ErrorResponse(w, http.StatusConflict, "this request has been discarded")
			return
		}

		// Insert new message into db.
		// $1 - Request ID
		// $2 - Message content
		msg, err := scanRequestMessage(q.QueryRow(r.Context(), `
			INSERT INTO public.request_messages (request_id, role, content)
			VALUES ($1, 'user', $2)
			RETURNING `+requestMessageColumns, req.ID, body.Content))
		if err != nil {
			dbError(w, "CREATE REQUEST MESSAGE", err)
			return
		}

		// Send created message to client.
		util.JSONResponse(w, http.StatusCreated, msg)
	}
}

// Asks booth to draft tickets for a request.
// NOTE: drafting isn't built yet. This validates the request and responds
// with 202, and does nothing else.
func handleDraftRequest(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		req, ok := requireRequest(w, r, q, orgID)
		if !ok {
			return
		}

		// Requests that are finished can't be drafted again.
		if oneOf(req.Status, models.RequestStatusDiscarded, models.RequestStatusSent) {
			util.ErrorResponse(w, http.StatusConflict, "this request is "+req.Status+" and can't be drafted")
			return
		}

		util.JSONResponse(w, http.StatusAccepted, map[string]string{"status": "queued"})
	}
}
