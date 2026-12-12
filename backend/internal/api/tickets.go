package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

var (
	ticketTypes      = []string{"bug", "feature", "task", "question"}
	ticketPriorities = []string{"low", "medium", "high"}
	ticketStatuses   = []string{
		models.TicketStatusDraft, models.TicketStatusNeedsReview, models.TicketStatusApproved,
		models.TicketStatusSent, models.TicketStatusRejected,
	}

	// Statuses in which the spec and routing of a ticket can still be edited.
	ticketEditableStatuses = []string{models.TicketStatusDraft, models.TicketStatusNeedsReview, models.TicketStatusApproved}
)

// Limits on the size of a ticket spec.
const (
	maxTicketTextLength      = 20000
	maxAcceptanceCriteria    = 50
	maxAcceptanceCriteriaLen = 1000
)

// Request Models

type createTicketRequest struct {
	Title                   string           `json:"title"`
	Type                    string           `json:"type"`
	Priority                string           `json:"priority"`
	Problem                 string           `json:"problem"`
	AcceptanceCriteria      []string         `json:"acceptance_criteria"`
	Context                 string           `json:"context"`
	Notes                   string           `json:"notes"`
	AssigneeID              *string          `json:"assignee_id"`
	TeamID                  *string          `json:"team_id"`
	DestinationConnectionID optional[string] `json:"destination_connection_id"`
}

// Pointers differentiate between a field not being changed and an empty value.
// assignee_id, team_id and destination_connection_id can also be set to null, to clear them.
// status can only be set to "draft" or "needs_review", which un-approves an approved
// ticket or restores a rejected one (owners and admins only). "needs_review" exists so
// that undoing an approval or rejection can put a ticket back exactly where it was.
type updateTicketRequest struct {
	Title                   *string          `json:"title"`
	Type                    *string          `json:"type"`
	Priority                *string          `json:"priority"`
	Problem                 *string          `json:"problem"`
	AcceptanceCriteria      *[]string        `json:"acceptance_criteria"`
	Context                 *string          `json:"context"`
	Notes                   *string          `json:"notes"`
	AssigneeID              optional[string] `json:"assignee_id"`
	TeamID                  optional[string] `json:"team_id"`
	DestinationConnectionID optional[string] `json:"destination_connection_id"`
	Status                  *string          `json:"status"`
}

type rejectTicketRequest struct {
	Reason string `json:"reason"`
}

// Queries

// The key of a ticket (e.g. ACM-142), for a table aliased as t. Computed from the
// organisation's current prefix, so changing the prefix changes how every key is displayed.
const ticketKeyExpr = `((SELECT o.ticket_prefix FROM public.organisations o WHERE o.id = t.organisation_id) || '-' || t.number)`

// Columns of a ticket, for a table aliased as t.
const ticketColumns = `t.id::text, t.organisation_id::text, t.number, ` + ticketKeyExpr + `,
	t.request_id::text, t.title, t.type, t.priority,
	t.problem, t.acceptance_criteria, t.context, t.notes,
	t.assignee_id::text, t.team_id::text, t.destination_connection_id::text,
	t.confidence::float8, t.rationale, t.status, t.external_key, t.external_url,
	t.approved_by::text, t.sent_by::text, t.sent_at, t.created_at, t.updated_at`

func scanTicket(row pgx.Row) (models.Ticket, error) {
	var t models.Ticket
	err := row.Scan(&t.ID, &t.OrganisationID, &t.Number, &t.Key, &t.RequestID, &t.Title, &t.Type, &t.Priority,
		&t.Problem, &t.AcceptanceCriteria, &t.Context, &t.Notes,
		&t.AssigneeID, &t.TeamID, &t.DestinationConnectionID,
		&t.Confidence, &t.Rationale, &t.Status, &t.ExternalKey, &t.ExternalURL,
		&t.ApprovedBy, &t.SentBy, &t.SentAt, &t.CreatedAt, &t.UpdatedAt)

	// Always send an array to the client, never null.
	if t.AcceptanceCriteria == nil {
		t.AcceptanceCriteria = []string{}
	}
	return t, err
}

// Runs "SELECT <ticket columns> FROM tickets t <suffix>" and returns the tickets.
// The rows are fully read and closed before returning, so this is safe inside a transaction.
func queryTickets(ctx context.Context, q db.Querier, suffix string, args ...any) ([]models.Ticket, error) {
	rows, err := q.Query(ctx, `SELECT `+ticketColumns+` FROM public.tickets t `+suffix, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	// Initialised as an empty array so the client receives [] rather than null.
	tickets := make([]models.Ticket, 0)
	for rows.Next() {
		t, err := scanTicket(rows)
		if err != nil {
			return nil, err
		}
		tickets = append(tickets, t)
	}
	return tickets, rows.Err()
}

// Returns one ticket of an organisation. pgx.ErrNoRows if it doesn't exist in this organisation.
func fetchTicket(ctx context.Context, q db.Querier, orgID, ticketID string) (models.Ticket, error) {
	// $1 - Ticket ID
	// $2 - Organisation ID
	return scanTicket(q.QueryRow(ctx, `
		SELECT `+ticketColumns+`
		FROM public.tickets t
		WHERE t.id = $1 AND t.organisation_id = $2
	`, ticketID, orgID))
}

// Records an entry in the audit trail of a ticket. actor nil means booth.
func insertTicketEvent(ctx context.Context, q db.Querier, ticketID string, actor *string, kind string, payload map[string]any) error {
	if payload == nil {
		payload = map[string]any{}
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	// $1 - Ticket ID
	// $2 - Actor's User ID (optional)
	// $3 - Event kind
	// $4 - Event payload
	_, err = q.Exec(ctx, `
		INSERT INTO public.ticket_events (ticket_id, actor_id, kind, payload)
		VALUES ($1, $2, $3, $4::jsonb)
	`, ticketID, actor, kind, string(raw))
	return err
}

// Recomputes the status of a request from the statuses of its tickets, and returns it.
// Called inside the same transaction by everything that creates a ticket or changes
// a ticket's status, so a request never disagrees with its tickets. The rule:
//
//	request is discarded                    -> left alone (only a person discards a request)
//	no tickets                              -> drafting
//	any ticket is draft or needs_review     -> needs_review (a human still has something to look at)
//	otherwise, any ticket is approved       -> ready        (everything reviewed, something waiting to be sent)
//	otherwise, at least one ticket is sent  -> sent         (the rest were rejected)
//	otherwise (every ticket is rejected)    -> drafting     (nothing usable has been produced)
//
// The request row is locked first, so two tickets of one request changing at the
// same time are applied one after the other and the second sees the first.
func syncRequestStatus(ctx context.Context, tx pgx.Tx, requestID string) (string, error) {
	// $1 - Request ID
	var current string
	if err := tx.QueryRow(ctx, `
		SELECT status FROM public.requests WHERE id = $1 FOR UPDATE
	`, requestID).Scan(&current); err != nil {
		return "", err
	}
	if current == models.RequestStatusDiscarded {
		return current, nil
	}

	// $1 - Request ID
	var next string
	if err := tx.QueryRow(ctx, `
		SELECT CASE
			WHEN count(*) = 0 THEN 'drafting'
			WHEN count(*) FILTER (WHERE status IN ('draft', 'needs_review')) > 0 THEN 'needs_review'
			WHEN count(*) FILTER (WHERE status = 'approved') > 0 THEN 'ready'
			WHEN count(*) FILTER (WHERE status = 'sent') > 0 THEN 'sent'
			ELSE 'drafting'
		END
		FROM public.tickets
		WHERE request_id = $1
	`, requestID).Scan(&next); err != nil {
		return "", err
	}

	// Only written when it changes, so updated_at isn't touched for nothing.
	if next != current {
		if _, err := tx.Exec(ctx, `
			UPDATE public.requests SET status = $2 WHERE id = $1
		`, requestID, next); err != nil {
			return "", err
		}
	}
	return next, nil
}

// Checks that the assignee, team and destination of a ticket all belong to the organisation.
// Problems are added to fields. nil values are skipped.
func validateTicketRefs(ctx context.Context, q db.Querier, orgID string, assignee, team, destination *string, fields map[string]string) error {
	if assignee != nil {
		valid, err := isOrgMember(ctx, q, orgID, *assignee)
		if err != nil {
			return err
		}
		if !valid {
			fields["assignee_id"] = "must be a member of this organisation"
		}
	}
	if team != nil {
		valid, err := orgRowExists(ctx, q, "teams", *team, orgID)
		if err != nil {
			return err
		}
		if !valid {
			fields["team_id"] = "must be a team in this organisation"
		}
	}
	if destination != nil {
		valid, err := isOrgDestination(ctx, q, orgID, *destination)
		if err != nil {
			return err
		}
		if !valid {
			fields["destination_connection_id"] = "must be a destination connection in this organisation"
		}
	}
	return nil
}

// Trims acceptance criteria, drops empty ones, and reports problems in fields.
func cleanAcceptanceCriteria(criteria []string, fields map[string]string) []string {
	cleaned := make([]string, 0, len(criteria))
	for _, c := range criteria {
		c = strings.TrimSpace(c)
		if c == "" {
			continue
		}
		if len([]rune(c)) > maxAcceptanceCriteriaLen {
			fields["acceptance_criteria"] = "each item must be 1000 characters or fewer"
		}
		cleaned = append(cleaned, c)
	}
	if len(cleaned) > maxAcceptanceCriteria {
		fields["acceptance_criteria"] = "must have 50 items or fewer"
	}
	return cleaned
}

// Reports in fields if a free-text ticket field is too long.
func checkTicketText(name, value string, fields map[string]string) {
	if len([]rune(value)) > maxTicketTextLength {
		fields[name] = "must be 20000 characters or fewer"
	}
}

// Reads the ticket id from the URL, responding with 404 if it isn't a valid id.
func ticketIDFromPath(w http.ResponseWriter, r *http.Request) (string, bool) {
	ticketID := r.PathValue("ticketID")
	if !isUUID(ticketID) {
		util.ErrorResponse(w, http.StatusNotFound, "ticket not found")
		return "", false
	}
	return ticketID, true
}

// Moves a ticket from one of the allowed statuses to a new status, inside tx,
// records the event, and recomputes the status of its request (see syncRequestStatus).
// Extra column assignments are applied in the same update.
// Responds with 404 if the ticket isn't in this organisation, or 409 if it is
// in a status the transition isn't allowed from. Returns the updated ticket.
func transitionTicket(
	w http.ResponseWriter, r *http.Request, tx pgx.Tx,
	orgID, ticketID string, from []string, sets *updateSet,
	actor string, eventKind string, payload map[string]any,
) (models.Ticket, bool) {
	// The status guard is part of the WHERE clause, so two people acting at once can't both succeed.
	// $1 - Ticket ID
	// $2 - Organisation ID
	// $3 - Statuses the transition is allowed from
	query, args := buildUpdate("public.tickets t", sets,
		"t.id = $1 AND t.organisation_id = $2 AND t.status = ANY($3)", ticketID, orgID, from)
	ticket, err := scanTicket(tx.QueryRow(r.Context(), query+" RETURNING "+ticketColumns, args...))
	if err != nil {
		if !isNoRows(err) {
			dbError(w, "TRANSITION TICKET", err)
			return models.Ticket{}, false
		}

		// Nothing was updated: either the ticket doesn't exist here, or its status doesn't allow this.
		current, err := fetchTicket(r.Context(), tx, orgID, ticketID)
		if err != nil {
			if isNoRows(err) {
				util.ErrorResponse(w, http.StatusNotFound, "ticket not found")
				return models.Ticket{}, false
			}
			dbError(w, "TRANSITION TICKET", err)
			return models.Ticket{}, false
		}
		util.ErrorResponse(w, http.StatusConflict,
			fmt.Sprintf("a ticket that is %s can't be %s", strings.ReplaceAll(current.Status, "_", " "), eventKind))
		return models.Ticket{}, false
	}

	if err := insertTicketEvent(r.Context(), tx, ticketID, &actor, eventKind, payload); err != nil {
		dbError(w, "TRANSITION TICKET", err)
		return models.Ticket{}, false
	}

	// The request follows its tickets.
	if _, err := syncRequestStatus(r.Context(), tx, ticket.RequestID); err != nil {
		dbError(w, "TRANSITION TICKET", err)
		return models.Ticket{}, false
	}
	return ticket, true
}

// Handlers

// Adds a ticket to a request by hand. Any member.
// The ticket starts as a draft with no confidence (booth didn't write it),
// which moves the request to needs_review.
func handleCreateTicket(q db.Querier) http.HandlerFunc {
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

		// Decode and validate request body.
		var body createTicketRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		body.Title = strings.TrimSpace(body.Title)
		if body.Type == "" {
			body.Type = "task"
		}
		if body.Priority == "" {
			body.Priority = "medium"
		}

		fields := map[string]string{}
		if body.Title == "" || len([]rune(body.Title)) > 200 {
			fields["title"] = "must be between 1 and 200 characters"
		}
		if !oneOf(body.Type, ticketTypes...) {
			fields["type"] = "must be one of bug, feature, task, question"
		}
		if !oneOf(body.Priority, ticketPriorities...) {
			fields["priority"] = "must be one of low, medium, high"
		}
		checkTicketText("problem", body.Problem, fields)
		checkTicketText("context", body.Context, fields)
		checkTicketText("notes", body.Notes, fields)
		criteria := cleanAcceptanceCriteria(body.AcceptanceCriteria, fields)

		// When no destination is given, use the organisation's default destination.
		destination := body.DestinationConnectionID.Value
		if !body.DestinationConnectionID.Set {
			settings, err := fetchSettings(r.Context(), q, orgID)
			if err != nil {
				dbError(w, "CREATE TICKET", err)
				return
			}
			destination = settings.DefaultDestinationConnectionID
		}

		if err := validateTicketRefs(r.Context(), q, orgID, body.AssigneeID, body.TeamID, destination, fields); err != nil {
			dbError(w, "CREATE TICKET", err)
			return
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}

		// Tickets can't be added to a request that is finished.
		if oneOf(req.Status, models.RequestStatusDiscarded, models.RequestStatusSent) {
			util.ErrorResponse(w, http.StatusConflict, "this request is "+req.Status+" and can't take new tickets")
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "CREATE TICKET", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Insert new ticket into db. Status defaults to draft; confidence stays NULL.
		// $1  - Organisation ID
		// $2  - Request ID
		// $3  - Title
		// $4  - Type
		// $5  - Priority
		// $6  - Problem
		// $7  - Acceptance criteria
		// $8  - Context
		// $9  - Notes
		// $10 - Assignee's User ID (optional)
		// $11 - Team ID (optional)
		// $12 - Destination connection ID (optional)
		ticket, err := scanTicket(tx.QueryRow(r.Context(), `
			INSERT INTO public.tickets AS t (
				organisation_id, request_id, title, type, priority, problem,
				acceptance_criteria, context, notes, assignee_id, team_id, destination_connection_id
			)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
			RETURNING `+ticketColumns,
			orgID, req.ID, body.Title, body.Type, body.Priority, body.Problem,
			criteria, body.Context, body.Notes, body.AssigneeID, body.TeamID, destination))
		if err != nil {
			dbError(w, "CREATE TICKET", err)
			return
		}

		if err := insertTicketEvent(r.Context(), tx, ticket.ID, &m.UserID, models.TicketEventCreated, map[string]any{"manual": true}); err != nil {
			dbError(w, "CREATE TICKET", err)
			return
		}

		// The request now has a draft to look at.
		if _, err := syncRequestStatus(r.Context(), tx, ticket.RequestID); err != nil {
			dbError(w, "CREATE TICKET", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "CREATE TICKET", err)
			return
		}

		// Send created ticket to client.
		util.JSONResponse(w, http.StatusCreated, ticket)
	}
}

// Returns the tickets of an organisation, most recently updated first.
// ?status=a,b filters by status. ?assignee=me|<user id> filters by assignee.
// ?request_id=<id> only returns the tickets of one request.
// ?q=<text> matches the title, or the key: "acm-12" matches keys starting with ACM-12,
// "12" matches ticket 12. An exact key or number match is listed first.
func handleListTickets(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		// Build WHERE clause from query params.
		// $1 - Organisation ID
		where := []string{"t.organisation_id = $1"}
		args := []any{orgID}
		fields := map[string]string{}

		if raw := r.URL.Query().Get("status"); raw != "" {
			statuses := strings.Split(raw, ",")
			for _, s := range statuses {
				if !oneOf(s, ticketStatuses...) {
					fields["status"] = "unknown status: " + s
				}
			}
			args = append(args, statuses)
			where = append(where, fmt.Sprintf("t.status = ANY($%d)", len(args)))
		}
		if assignee := r.URL.Query().Get("assignee"); assignee != "" {
			if assignee == "me" {
				assignee = m.UserID
			}
			if !isUUID(assignee) {
				fields["assignee"] = "must be me or a user id"
			}
			args = append(args, assignee)
			where = append(where, fmt.Sprintf("t.assignee_id = $%d", len(args)))
		}
		if requestID := r.URL.Query().Get("request_id"); requestID != "" {
			if !isUUID(requestID) {
				fields["request_id"] = "must be a request id"
			}
			args = append(args, requestID)
			where = append(where, fmt.Sprintf("t.request_id = $%d", len(args)))
		}
		order := "t.updated_at DESC, t.id"
		if search := strings.TrimSpace(r.URL.Query().Get("q")); search != "" {
			if len([]rune(search)) > 200 {
				fields["q"] = "must be 200 characters or fewer"
			}
			// Title: a plain substring match, % and _ are matched literally.
			// Key: a prefix match on the whole key, or an exact ticket number.
			args = append(args, search, "%"+likeEscaper.Replace(search)+"%", likeEscaper.Replace(search)+"%")
			raw, contains, prefix := len(args)-2, len(args)-1, len(args)
			where = append(where, fmt.Sprintf(
				`(t.title ILIKE $%[2]d ESCAPE '\' OR %[4]s ILIKE $%[3]d ESCAPE '\' OR t.number::text = $%[1]d)`,
				raw, contains, prefix, ticketKeyExpr))
			order = fmt.Sprintf(`(upper(%[2]s) = upper($%[1]d) OR t.number::text = $%[1]d) DESC, `, raw, ticketKeyExpr) + order
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}

		tickets, err := queryTickets(r.Context(), q, `
			WHERE `+strings.Join(where, " AND ")+`
			ORDER BY `+order+`
			LIMIT 200
		`, args...)
		if err != nil {
			dbError(w, "LIST TICKETS", err)
			return
		}

		// Send tickets to client.
		util.JSONResponse(w, http.StatusOK, tickets)
	}
}

// Returns the audit trail of a ticket, oldest first.
func fetchTicketEvents(ctx context.Context, q db.Querier, ticketID string) ([]models.TicketEvent, error) {
	// $1 - Ticket ID
	rows, err := q.Query(ctx, `
		SELECT id::text, ticket_id::text, actor_id::text, kind, payload, created_at
		FROM public.ticket_events
		WHERE ticket_id = $1
		ORDER BY created_at, id
		LIMIT 200
	`, ticketID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	// Initialised as an empty array so the client receives [] rather than null.
	events := make([]models.TicketEvent, 0)
	for rows.Next() {
		var e models.TicketEvent
		if err := rows.Scan(&e.ID, &e.TicketID, &e.ActorID, &e.Kind, &e.Payload, &e.CreatedAt); err != nil {
			return nil, err
		}
		events = append(events, e)
	}
	return events, rows.Err()
}

// Responds with a ticket and its audit trail, or 404 if the lookup found nothing.
func respondTicketDetail(w http.ResponseWriter, r *http.Request, q db.Querier, label string, ticket models.Ticket, err error) {
	if err != nil {
		if isNoRows(err) {
			util.ErrorResponse(w, http.StatusNotFound, "ticket not found")
			return
		}
		dbError(w, label, err)
		return
	}

	events, err := fetchTicketEvents(r.Context(), q, ticket.ID)
	if err != nil {
		dbError(w, label, err)
		return
	}

	// Send ticket to client.
	util.JSONResponse(w, http.StatusOK, models.TicketDetailDTO{Ticket: ticket, Events: events})
}

// Returns a ticket with its audit trail.
func handleFetchTicket(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		ticketID, ok := ticketIDFromPath(w, r)
		if !ok {
			return
		}

		ticket, err := fetchTicket(r.Context(), q, orgID, ticketID)
		respondTicketDetail(w, r, q, "FETCH TICKET", ticket, err)
	}
}

// A ticket key as typed by a person: a prefix, a dash and a number, in any case ("acm-12").
var ticketKeyPattern = regexp.MustCompile(`^([A-Za-z][A-Za-z0-9]{1,4})-([0-9]{1,9})$`)

// Parses a ticket key into its uppercased prefix and number.
func parseTicketKey(key string) (string, int, bool) {
	match := ticketKeyPattern.FindStringSubmatch(strings.TrimSpace(key))
	if match == nil {
		return "", 0, false
	}
	n, err := strconv.Atoi(match[2])
	if err != nil || n <= 0 {
		return "", 0, false
	}
	return strings.ToUpper(match[1]), n, true
}

// Returns a ticket with its audit trail, found by its key (e.g. ACM-142, any case).
// The prefix must be the organisation's current prefix; 404 otherwise.
func handleFetchTicketByKey(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		prefix, number, ok := parseTicketKey(r.PathValue("key"))
		if !ok {
			util.ErrorResponse(w, http.StatusNotFound, "ticket not found")
			return
		}

		// $1 - Organisation ID
		// $2 - Prefix
		// $3 - Number
		ticket, err := scanTicket(q.QueryRow(r.Context(), `
			SELECT `+ticketColumns+`
			FROM public.tickets t
			JOIN public.organisations o ON o.id = t.organisation_id
			WHERE t.organisation_id = $1 AND o.ticket_prefix = $2 AND t.number = $3
		`, orgID, prefix, number))
		respondTicketDetail(w, r, q, "FETCH TICKET BY KEY", ticket, err)
	}
}

// Edits the spec or routing of a ticket. Any member, while the ticket is a
// draft, needs review or is approved.
// Setting status to "draft" or "needs_review" un-approves or restores a ticket (owners
// and admins only); "needs_review" is only reachable from approved or rejected.
func handleUpdateTicket(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		ticketID, ok := ticketIDFromPath(w, r)
		if !ok {
			return
		}

		// Decode request body.
		var body updateTicketRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Validate and collect the fields that were provided.
		sets := &updateSet{}
		fields := map[string]string{}
		changed := []string{} // names of changed fields, recorded in the event
		reassigned := false

		if body.Title != nil {
			title := strings.TrimSpace(*body.Title)
			if title == "" || len([]rune(title)) > 200 {
				fields["title"] = "must be between 1 and 200 characters"
			}
			sets.add("title", title)
			changed = append(changed, "title")
		}
		if body.Type != nil {
			if !oneOf(*body.Type, ticketTypes...) {
				fields["type"] = "must be one of bug, feature, task, question"
			}
			sets.add("type", *body.Type)
			changed = append(changed, "type")
		}
		if body.Priority != nil {
			if !oneOf(*body.Priority, ticketPriorities...) {
				fields["priority"] = "must be one of low, medium, high"
			}
			sets.add("priority", *body.Priority)
			changed = append(changed, "priority")
		}
		if body.Problem != nil {
			checkTicketText("problem", *body.Problem, fields)
			sets.add("problem", *body.Problem)
			changed = append(changed, "problem")
		}
		if body.AcceptanceCriteria != nil {
			sets.add("acceptance_criteria", cleanAcceptanceCriteria(*body.AcceptanceCriteria, fields))
			changed = append(changed, "acceptance_criteria")
		}
		if body.Context != nil {
			checkTicketText("context", *body.Context, fields)
			sets.add("context", *body.Context)
			changed = append(changed, "context")
		}
		if body.Notes != nil {
			checkTicketText("notes", *body.Notes, fields)
			sets.add("notes", *body.Notes)
			changed = append(changed, "notes")
		}
		if body.AssigneeID.Set {
			sets.add("assignee_id", body.AssigneeID.Value)
			changed = append(changed, "assignee_id")
			reassigned = true
		}
		if body.TeamID.Set {
			sets.add("team_id", body.TeamID.Value)
			changed = append(changed, "team_id")
			reassigned = true
		}
		if body.DestinationConnectionID.Set {
			sets.add("destination_connection_id", body.DestinationConnectionID.Value)
			changed = append(changed, "destination_connection_id")
		}
		if body.Status != nil {
			// Every other status is reached through approve / reject / send.
			if !oneOf(*body.Status, models.TicketStatusDraft, models.TicketStatusNeedsReview) {
				fields["status"] = "can only be set to draft or needs_review"
			}
			sets.add("status", *body.Status)
			sets.addRaw("approved_by = NULL")
			changed = append(changed, "status")
		}

		if err := validateTicketRefs(r.Context(), q, orgID,
			body.AssigneeID.Value, body.TeamID.Value, body.DestinationConnectionID.Value, fields); err != nil {
			dbError(w, "UPDATE TICKET", err)
			return
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// Moving a ticket back to draft or needs_review is a review decision.
		if body.Status != nil && !requireRole(w, m, adminRoles...) {
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "UPDATE TICKET", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Lock the ticket and read its current status.
		// $1 - Ticket ID
		// $2 - Organisation ID
		var status string
		err = tx.QueryRow(r.Context(), `
			SELECT status FROM public.tickets
			WHERE id = $1 AND organisation_id = $2
			FOR UPDATE
		`, ticketID, orgID).Scan(&status)
		if err != nil {
			if isNoRows(err) {
				util.ErrorResponse(w, http.StatusNotFound, "ticket not found")
				return
			}
			dbError(w, "UPDATE TICKET", err)
			return
		}

		// Sent tickets are never editable. Rejected tickets can only be restored to draft
		// or needs_review (optionally with edits in the same request).
		editable := oneOf(status, ticketEditableStatuses...)
		restoring := body.Status != nil && status == models.TicketStatusRejected
		if !editable && !restoring {
			util.ErrorResponse(w, http.StatusConflict,
				fmt.Sprintf("a ticket that is %s can't be edited", strings.ReplaceAll(status, "_", " ")))
			return
		}

		// needs_review is only a way back from a review decision, not a way to skip a draft forward.
		if body.Status != nil && *body.Status == models.TicketStatusNeedsReview &&
			!oneOf(status, models.TicketStatusApproved, models.TicketStatusRejected) {
			util.ErrorResponse(w, http.StatusConflict,
				fmt.Sprintf("a ticket that is %s can't be moved back to needs review", strings.ReplaceAll(status, "_", " ")))
			return
		}

		// Update ticket in db.
		query, args := buildUpdate("public.tickets t", sets, "t.id = $1 AND t.organisation_id = $2", ticketID, orgID)
		ticket, err := scanTicket(tx.QueryRow(r.Context(), query+" RETURNING "+ticketColumns, args...))
		if err != nil {
			dbError(w, "UPDATE TICKET", err)
			return
		}

		// Record what changed. Changing who the ticket is routed to is its own kind of event.
		kind := models.TicketEventEdited
		if reassigned {
			kind = models.TicketEventReassigned
		}
		payload := map[string]any{"fields": changed}
		if body.Status != nil {
			payload["from_status"] = status
			payload["to_status"] = ticket.Status
		}
		if err := insertTicketEvent(r.Context(), tx, ticketID, &m.UserID, kind, payload); err != nil {
			dbError(w, "UPDATE TICKET", err)
			return
		}

		// The request follows its tickets.
		if body.Status != nil {
			if _, err := syncRequestStatus(r.Context(), tx, ticket.RequestID); err != nil {
				dbError(w, "UPDATE TICKET", err)
				return
			}
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "UPDATE TICKET", err)
			return
		}

		// Send updated ticket to client.
		util.JSONResponse(w, http.StatusOK, ticket)
	}
}

// Approves a ticket (draft or needs review -> approved). Owners and admins only.
func handleApproveTicket(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		ticketID, ok := ticketIDFromPath(w, r)
		if !ok {
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "APPROVE TICKET", err)
			return
		}
		defer tx.Rollback(r.Context())

		sets := &updateSet{}
		sets.add("status", models.TicketStatusApproved)
		sets.add("approved_by", m.UserID)

		ticket, ok := transitionTicket(w, r, tx, orgID, ticketID,
			[]string{models.TicketStatusDraft, models.TicketStatusNeedsReview},
			sets, m.UserID, models.TicketEventApproved, nil)
		if !ok {
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "APPROVE TICKET", err)
			return
		}

		// Send approved ticket to client.
		util.JSONResponse(w, http.StatusOK, ticket)
	}
}

// Rejects a ticket (draft, needs review or approved -> rejected), with an optional reason.
// Owners and admins only.
func handleRejectTicket(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		ticketID, ok := ticketIDFromPath(w, r)
		if !ok {
			return
		}

		// The body is optional.
		var body rejectTicketRequest
		if !decodeOptionalJSON(w, r, &body) {
			return
		}
		body.Reason = strings.TrimSpace(body.Reason)
		if len([]rune(body.Reason)) > 1000 {
			util.ValidationResponse(w, map[string]string{"reason": "must be 1000 characters or fewer"})
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "REJECT TICKET", err)
			return
		}
		defer tx.Rollback(r.Context())

		sets := &updateSet{}
		sets.add("status", models.TicketStatusRejected)
		sets.addRaw("approved_by = NULL")

		payload := map[string]any{}
		if body.Reason != "" {
			payload["reason"] = body.Reason
		}

		ticket, ok := transitionTicket(w, r, tx, orgID, ticketID,
			[]string{models.TicketStatusDraft, models.TicketStatusNeedsReview, models.TicketStatusApproved},
			sets, m.UserID, models.TicketEventRejected, payload)
		if !ok {
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "REJECT TICKET", err)
			return
		}

		// Send rejected ticket to client.
		util.JSONResponse(w, http.StatusOK, ticket)
	}
}

// Sends an approved ticket to its destination (approved -> sent). Owners and admins only.
// NOTE: nothing is pushed to the destination yet. The ticket is marked as sent
// locally, with who sent it and when; external_key and external_url stay null.
// When every ticket of the request is sent or rejected, the request becomes sent
// (see syncRequestStatus). The requester gets a ticket-sent notification.
func handleSendTicket(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		ticketID, ok := ticketIDFromPath(w, r)
		if !ok {
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "SEND TICKET", err)
			return
		}
		defer tx.Rollback(r.Context())

		// An approved ticket still needs somewhere to go.
		// $1 - Ticket ID
		// $2 - Organisation ID
		var approvedWithoutDestination bool
		err = tx.QueryRow(r.Context(), `
			SELECT status = 'approved' AND destination_connection_id IS NULL
			FROM public.tickets
			WHERE id = $1 AND organisation_id = $2
			FOR UPDATE
		`, ticketID, orgID).Scan(&approvedWithoutDestination)
		if err != nil && !isNoRows(err) {
			dbError(w, "SEND TICKET", err)
			return
		}
		if approvedWithoutDestination {
			util.ErrorResponse(w, http.StatusConflict, "this ticket has no destination")
			return
		}

		sets := &updateSet{}
		sets.add("status", models.TicketStatusSent)
		sets.add("sent_by", m.UserID)
		sets.addRaw("sent_at = now()")

		ticket, ok := transitionTicket(w, r, tx, orgID, ticketID,
			[]string{models.TicketStatusApproved},
			sets, m.UserID, models.TicketEventSent, nil)
		if !ok {
			return
		}

		// Tell the person who asked that their request went out, unless they sent it themselves.
		if err := notifyTicketSent(r.Context(), tx, ticket, m.UserID); err != nil {
			dbError(w, "SEND TICKET", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "SEND TICKET", err)
			return
		}

		// Send sent ticket to client.
		util.JSONResponse(w, http.StatusOK, ticket)
	}
}
