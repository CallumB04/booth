package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Maximum size of a connection's config.
const maxConnectionConfigBytes = 16 << 10

// Statuses a client is allowed to set. "error" is only ever set by booth.
// NOTE: there is no OAuth yet, so these only change the status stored locally.
var connectionClientStatuses = []string{
	models.ConnectionStatusPending, models.ConnectionStatusConnected, models.ConnectionStatusDisconnected,
}

// Request Models

type createConnectionRequest struct {
	Provider string          `json:"provider"`
	Role     string          `json:"role"` // optional, must match the provider's role when given
	Config   json.RawMessage `json:"config"`
}

type updateConnectionRequest struct {
	Config json.RawMessage `json:"config"` // replaces the whole config
	Status *string         `json:"status"`
}

// Queries

const connectionColumns = `id::text, organisation_id::text, provider, role, status, config, error_message, connected_by::text, created_at, updated_at`

func scanConnection(row pgx.Row) (models.Connection, error) {
	var c models.Connection
	err := row.Scan(&c.ID, &c.OrganisationID, &c.Provider, &c.Role, &c.Status, &c.Config, &c.ErrorMessage, &c.ConnectedBy, &c.CreatedAt, &c.UpdatedAt)
	if err == nil {
		c.Config = stripConfigSecrets(c.Config)
	}
	return c, err
}

// Removes anything that looks like a credential from a connection's config before
// it is sent to a client. Nothing stores credentials there today; this keeps it
// that way once real integrations exist.
func stripConfigSecrets(config json.RawMessage) json.RawMessage {
	var obj map[string]json.RawMessage
	if err := json.Unmarshal(config, &obj); err != nil || obj == nil {
		return json.RawMessage(`{}`)
	}

	for key := range obj {
		k := strings.ToLower(key)
		if strings.Contains(k, "token") || strings.Contains(k, "secret") || strings.Contains(k, "password") ||
			oneOf(k, "api_key", "apikey", "access_key", "private_key", "client_key") {
			delete(obj, key)
		}
	}

	cleaned, err := json.Marshal(obj)
	if err != nil {
		return json.RawMessage(`{}`)
	}
	return cleaned
}

// Returns one connection of an organisation. pgx.ErrNoRows if it doesn't exist in this organisation.
func fetchConnection(ctx context.Context, q db.Querier, orgID, connectionID string) (models.Connection, error) {
	// $1 - Connection ID
	// $2 - Organisation ID
	return scanConnection(q.QueryRow(ctx, `
		SELECT `+connectionColumns+`
		FROM public.connections
		WHERE id = $1 AND organisation_id = $2
	`, connectionID, orgID))
}

// Reports in fields if config is present but isn't a reasonably sized JSON object.
func checkConnectionConfig(config json.RawMessage, fields map[string]string) {
	if len(config) == 0 {
		return
	}
	if len(config) > maxConnectionConfigBytes || !isJSONObject(config) {
		fields["config"] = "must be a JSON object of 16KB or less"
	}
}

// Handlers

// Returns the connections of an organisation. Any member.
func handleListConnections(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		// $1 - Organisation ID
		rows, err := q.Query(r.Context(), `
			SELECT `+connectionColumns+`
			FROM public.connections
			WHERE organisation_id = $1
			ORDER BY created_at, id
			LIMIT 200
		`, orgID)
		if err != nil {
			dbError(w, "LIST CONNECTIONS", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Initialised as an empty array so the client receives [] rather than null.
		connections := make([]models.Connection, 0)
		for rows.Next() {
			c, err := scanConnection(rows)
			if err != nil {
				dbError(w, "LIST CONNECTIONS", err)
				return
			}
			connections = append(connections, c)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "LIST CONNECTIONS", err)
			return
		}

		// Send connections to client.
		util.JSONResponse(w, http.StatusOK, connections)
	}
}

// Creates a connection to a provider, with status "pending". Owners and admins only.
// An organisation can have one connection per provider.
// NOTE: there is no OAuth yet. The connection is only recorded.
func handleCreateConnection(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Decode and validate request body.
		var body createConnectionRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		if len(body.Config) == 0 || string(body.Config) == "null" {
			body.Config = json.RawMessage(`{}`)
		}

		// The role of a connection is decided by its provider.
		fields := map[string]string{}
		role, known := models.ConnectionProviderRoles[body.Provider]
		if !known {
			fields["provider"] = "must be one of slack, teams, jira, linear, github, notion, granola"
		} else if body.Role != "" && body.Role != role {
			fields["role"] = body.Provider + " is a " + role + " connection"
		}
		checkConnectionConfig(body.Config, fields)
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}

		// Run inside a transaction so a unique violation doesn't poison the caller's transaction.
		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "CREATE CONNECTION", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Insert new connection into db. Status defaults to pending.
		// $1 - Organisation ID
		// $2 - Provider
		// $3 - Role
		// $4 - Config
		// $5 - Authenticated User's ID
		connection, err := scanConnection(tx.QueryRow(r.Context(), `
			INSERT INTO public.connections (organisation_id, provider, role, config, connected_by)
			VALUES ($1, $2, $3, $4::jsonb, $5)
			RETURNING `+connectionColumns,
			orgID, body.Provider, role, string(body.Config), m.UserID))
		if err != nil {
			// This organisation already has a connection for this provider.
			if pgCode(err) == pgUniqueViolation {
				util.ErrorResponse(w, http.StatusConflict, "a "+body.Provider+" connection already exists")
				return
			}
			dbError(w, "CREATE CONNECTION", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "CREATE CONNECTION", err)
			return
		}

		// Send created connection to client.
		util.JSONResponse(w, http.StatusCreated, connection)
	}
}

// Updates the config and/or status of a connection. Owners and admins only.
// A client can set the status to pending, connected or disconnected.
// NOTE: there is no OAuth yet. This only changes the status stored locally.
func handleUpdateConnection(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Ensure the connection belongs to this organisation.
		connectionID := r.PathValue("connectionID")
		if !requireOrgRow(w, r, q, "connections", connectionID, orgID) {
			return
		}

		// Decode request body.
		var body updateConnectionRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Validate and collect the fields that were provided.
		sets := &updateSet{}
		fields := map[string]string{}
		if len(body.Config) > 0 && string(body.Config) != "null" {
			checkConnectionConfig(body.Config, fields)
			sets.add("config", string(body.Config))
		}
		if body.Status != nil {
			if !oneOf(*body.Status, connectionClientStatuses...) {
				fields["status"] = "must be one of pending, connected, disconnected"
			}
			sets.add("status", *body.Status)
			// Changing the status clears any previous error.
			sets.addRaw("error_message = NULL")
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// Update connection in db.
		// $1 - Connection ID
		// $2 - Organisation ID
		query, args := buildUpdate("public.connections", sets, "id = $1 AND organisation_id = $2", connectionID, orgID)
		connection, err := scanConnection(q.QueryRow(r.Context(), query+" RETURNING "+connectionColumns, args...))
		if err != nil {
			dbError(w, "UPDATE CONNECTION", err)
			return
		}

		// Send updated connection to client.
		util.JSONResponse(w, http.StatusOK, connection)
	}
}

// Disconnects a connection. Owners and admins only.
// By default the row is kept with status "disconnected", so tickets that point at it
// keep working; if it was the organisation's default destination, that default is
// cleared in the same transaction. ?purge=1 deletes the row.
func handleDeleteConnection(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Ensure the connection belongs to this organisation.
		connectionID := r.PathValue("connectionID")
		if !requireOrgRow(w, r, q, "connections", connectionID, orgID) {
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "DELETE CONNECTION", err)
			return
		}
		defer tx.Rollback(r.Context())

		// $1 - Connection ID
		// $2 - Organisation ID
		if r.URL.Query().Get("purge") == "1" {
			// The foreign key clears the organisation's default destination (on delete set null).
			_, err = tx.Exec(r.Context(), `
				DELETE FROM public.connections WHERE id = $1 AND organisation_id = $2
			`, connectionID, orgID)
		} else {
			_, err = tx.Exec(r.Context(), `
				UPDATE public.connections
				SET status = 'disconnected', error_message = NULL
				WHERE id = $1 AND organisation_id = $2
			`, connectionID, orgID)

			// New tickets must not default to a destination that is disconnected.
			if err == nil {
				_, err = tx.Exec(r.Context(), `
					UPDATE public.organisation_settings
					SET default_destination_connection_id = NULL
					WHERE organisation_id = $2 AND default_destination_connection_id = $1
				`, connectionID, orgID)
			}
		}
		if err != nil {
			dbError(w, "DELETE CONNECTION", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "DELETE CONNECTION", err)
			return
		}

		w.WriteHeader(http.StatusNoContent)
	}
}
