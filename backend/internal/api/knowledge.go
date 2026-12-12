package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

var knowledgeKinds = []string{
	models.KnowledgeKindTerm, models.KnowledgeKindPerson, models.KnowledgeKindRule, models.KnowledgeKindSource,
}

// Limits on the size of a knowledge entry.
const (
	maxKnowledgeBodyLength    = 20000
	maxKnowledgeMetadataBytes = 16 << 10
)

// Request Models

type createKnowledgeRequest struct {
	Kind     string          `json:"kind"`
	Title    string          `json:"title"`
	Body     string          `json:"body"`
	Metadata json.RawMessage `json:"metadata"`
}

// Pointers differentiate between a field not being changed and an empty value.
// The kind of an entry can't be changed.
type updateKnowledgeRequest struct {
	Title    *string         `json:"title"`
	Body     *string         `json:"body"`
	Metadata json.RawMessage `json:"metadata"`
}

// Queries

const knowledgeColumns = `id::text, organisation_id::text, kind, title, body, metadata, created_by::text, created_at, updated_at`

func scanKnowledgeEntry(row pgx.Row) (models.KnowledgeEntry, error) {
	var e models.KnowledgeEntry
	err := row.Scan(&e.ID, &e.OrganisationID, &e.Kind, &e.Title, &e.Body, &e.Metadata, &e.CreatedBy, &e.CreatedAt, &e.UpdatedAt)
	return e, err
}

// Returns one knowledge entry of an organisation. pgx.ErrNoRows if it doesn't exist in this organisation.
func fetchKnowledgeEntry(ctx context.Context, q db.Querier, orgID, entryID string) (models.KnowledgeEntry, error) {
	// $1 - Entry ID
	// $2 - Organisation ID
	return scanKnowledgeEntry(q.QueryRow(ctx, `
		SELECT `+knowledgeColumns+`
		FROM public.knowledge_entries
		WHERE id = $1 AND organisation_id = $2
	`, entryID, orgID))
}

// Reads the entry in the URL and ensures the member may change it (its creator, an owner or an admin).
// Responds with 404 or 403 otherwise.
func requireEditableKnowledgeEntry(w http.ResponseWriter, r *http.Request, q db.Querier, m member, orgID string) (models.KnowledgeEntry, bool) {
	entryID := r.PathValue("entryID")
	if !isUUID(entryID) {
		util.ErrorResponse(w, http.StatusNotFound, "knowledge entry not found")
		return models.KnowledgeEntry{}, false
	}

	entry, err := fetchKnowledgeEntry(r.Context(), q, orgID, entryID)
	if err != nil {
		if isNoRows(err) {
			util.ErrorResponse(w, http.StatusNotFound, "knowledge entry not found")
			return models.KnowledgeEntry{}, false
		}
		dbError(w, "FETCH KNOWLEDGE", err)
		return models.KnowledgeEntry{}, false
	}

	isCreator := entry.CreatedBy != nil && *entry.CreatedBy == m.UserID
	if !isCreator && !requireRole(w, m, adminRoles...) {
		return models.KnowledgeEntry{}, false
	}
	return entry, true
}

// Reports in fields if metadata is present but isn't a reasonably sized JSON object.
func checkKnowledgeMetadata(metadata json.RawMessage, fields map[string]string) {
	if len(metadata) == 0 {
		return
	}
	if len(metadata) > maxKnowledgeMetadataBytes || !isJSONObject(metadata) {
		fields["metadata"] = "must be a JSON object of 16KB or less"
	}
}

// Handlers

// Returns the knowledge entries of an organisation, most recently updated first.
// ?kind= filters by kind. ?q= searches titles and bodies.
func handleListKnowledge(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		// Build WHERE clause from query params.
		// $1 - Organisation ID
		where := []string{"organisation_id = $1"}
		args := []any{orgID}

		if kind := r.URL.Query().Get("kind"); kind != "" {
			if !oneOf(kind, knowledgeKinds...) {
				util.ValidationResponse(w, map[string]string{"kind": "must be one of term, person, rule, source"})
				return
			}
			args = append(args, kind)
			where = append(where, fmt.Sprintf("kind = $%d", len(args)))
		}
		if search := strings.TrimSpace(r.URL.Query().Get("q")); search != "" {
			// Full-text match (uses the gin index), or a plain substring of the title
			// so results appear while a word is still being typed.
			args = append(args, search)
			n := len(args)
			where = append(where, fmt.Sprintf(`(
				to_tsvector('english', title || ' ' || body) @@ websearch_to_tsquery('english', $%d)
				OR title ILIKE '%%' || $%d || '%%'
			)`, n, n))
		}

		rows, err := q.Query(r.Context(), `
			SELECT `+knowledgeColumns+`
			FROM public.knowledge_entries
			WHERE `+strings.Join(where, " AND ")+`
			ORDER BY updated_at DESC, id
			LIMIT 200
		`, args...)
		if err != nil {
			dbError(w, "LIST KNOWLEDGE", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Initialised as an empty array so the client receives [] rather than null.
		entries := make([]models.KnowledgeEntry, 0)
		for rows.Next() {
			entry, err := scanKnowledgeEntry(rows)
			if err != nil {
				dbError(w, "LIST KNOWLEDGE", err)
				return
			}
			entries = append(entries, entry)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "LIST KNOWLEDGE", err)
			return
		}

		// Send entries to client.
		util.JSONResponse(w, http.StatusOK, entries)
	}
}

// Creates a knowledge entry. Any member.
func handleCreateKnowledge(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		// Decode and validate request body.
		var body createKnowledgeRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		body.Title = strings.TrimSpace(body.Title)
		if len(body.Metadata) == 0 || string(body.Metadata) == "null" {
			body.Metadata = json.RawMessage(`{}`)
		}

		fields := map[string]string{}
		if !oneOf(body.Kind, knowledgeKinds...) {
			fields["kind"] = "must be one of term, person, rule, source"
		}
		if body.Title == "" || len([]rune(body.Title)) > 200 {
			fields["title"] = "must be between 1 and 200 characters"
		}
		if len([]rune(body.Body)) > maxKnowledgeBodyLength {
			fields["body"] = "must be 20000 characters or fewer"
		}
		checkKnowledgeMetadata(body.Metadata, fields)
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}

		// Insert new entry into db.
		// $1 - Organisation ID
		// $2 - Kind
		// $3 - Title
		// $4 - Body
		// $5 - Metadata
		// $6 - Authenticated User's ID
		entry, err := scanKnowledgeEntry(q.QueryRow(r.Context(), `
			INSERT INTO public.knowledge_entries (organisation_id, kind, title, body, metadata, created_by)
			VALUES ($1, $2, $3, $4, $5::jsonb, $6)
			RETURNING `+knowledgeColumns,
			orgID, body.Kind, body.Title, body.Body, string(body.Metadata), m.UserID))
		if err != nil {
			dbError(w, "CREATE KNOWLEDGE", err)
			return
		}

		// Send created entry to client.
		util.JSONResponse(w, http.StatusCreated, entry)
	}
}

// Updates a knowledge entry. Its creator, owners and admins only.
func handleUpdateKnowledge(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		entry, ok := requireEditableKnowledgeEntry(w, r, q, m, orgID)
		if !ok {
			return
		}

		// Decode request body.
		var body updateKnowledgeRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Validate and collect the fields that were provided.
		sets := &updateSet{}
		fields := map[string]string{}
		if body.Title != nil {
			title := strings.TrimSpace(*body.Title)
			if title == "" || len([]rune(title)) > 200 {
				fields["title"] = "must be between 1 and 200 characters"
			}
			sets.add("title", title)
		}
		if body.Body != nil {
			if len([]rune(*body.Body)) > maxKnowledgeBodyLength {
				fields["body"] = "must be 20000 characters or fewer"
			}
			sets.add("body", *body.Body)
		}
		if len(body.Metadata) > 0 {
			checkKnowledgeMetadata(body.Metadata, fields)
			sets.add("metadata", string(body.Metadata))
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// Update entry in db.
		// $1 - Entry ID
		// $2 - Organisation ID
		query, args := buildUpdate("public.knowledge_entries", sets, "id = $1 AND organisation_id = $2", entry.ID, orgID)
		updated, err := scanKnowledgeEntry(q.QueryRow(r.Context(), query+" RETURNING "+knowledgeColumns, args...))
		if err != nil {
			dbError(w, "UPDATE KNOWLEDGE", err)
			return
		}

		// Send updated entry to client.
		util.JSONResponse(w, http.StatusOK, updated)
	}
}

// Deletes a knowledge entry. Its creator, owners and admins only.
func handleDeleteKnowledge(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		entry, ok := requireEditableKnowledgeEntry(w, r, q, m, orgID)
		if !ok {
			return
		}

		// $1 - Entry ID
		// $2 - Organisation ID
		if _, err := q.Exec(r.Context(), `
			DELETE FROM public.knowledge_entries WHERE id = $1 AND organisation_id = $2
		`, entry.ID, orgID); err != nil {
			dbError(w, "DELETE KNOWLEDGE", err)
			return
		}

		w.WriteHeader(http.StatusNoContent)
	}
}
