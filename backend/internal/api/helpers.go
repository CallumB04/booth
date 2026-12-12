package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/auth"
	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Maximum size of a JSON request body (1MB).
const maxBodyBytes = 1 << 20

// Maximum number of rows returned by any list endpoint (no pagination yet).
const listLimit = 200

// Postgres error code for a unique constraint violation.
const pgUniqueViolation = "23505"

// Roles allowed to manage an organisation (settings, members, approvals, connections).
var adminRoles = []string{string(models.RoleOwner), string(models.RoleAdmin)}

var uuidPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// The authenticated user's membership of the organisation in the request URL.
type member struct {
	UserID string
	Role   string
}

// Whether this member is an owner or admin.
func (m member) isAdmin() bool {
	return oneOf(m.Role, adminRoles...)
}

// optional distinguishes "field absent" from "field set to null" in PATCH bodies.
// Set is true when the key was present; Value is nil when it was null.
type optional[T any] struct {
	Set   bool
	Value *T
}

func (o *optional[T]) UnmarshalJSON(b []byte) error {
	o.Set = true
	if bytes.Equal(bytes.TrimSpace(b), []byte("null")) {
		o.Value = nil
		return nil
	}
	var v T
	if err := json.Unmarshal(b, &v); err != nil {
		return err
	}
	o.Value = &v
	return nil
}

// Ordered list of column assignments for a dynamic UPDATE statement.
type updateSet struct {
	cols []string
	args []any
	raw  []bool // true when the entry is a complete SQL assignment with no argument
}

// Adds "col = <value>" to the update.
func (u *updateSet) add(col string, value any) {
	u.cols = append(u.cols, col)
	u.args = append(u.args, value)
	u.raw = append(u.raw, false)
}

// Adds a complete assignment written in SQL, e.g. "sent_at = now()".
func (u *updateSet) addRaw(assignment string) {
	u.cols = append(u.cols, assignment)
	u.args = append(u.args, nil)
	u.raw = append(u.raw, true)
}

func (u *updateSet) empty() bool {
	return len(u.cols) == 0
}

// Builds "UPDATE <table> SET col = $n, ... WHERE <where>".
// The where clause uses $1..$len(whereArgs); SET values are numbered after them.
// Callers append their own RETURNING clause.
func buildUpdate(table string, sets *updateSet, where string, whereArgs ...any) (string, []any) {
	args := append([]any{}, whereArgs...)
	parts := make([]string, 0, len(sets.cols))
	for i, col := range sets.cols {
		if sets.raw[i] {
			parts = append(parts, col)
			continue
		}
		args = append(args, sets.args[i])
		parts = append(parts, fmt.Sprintf("%s = $%d", col, len(args)))
	}
	return fmt.Sprintf("UPDATE %s SET %s WHERE %s", table, strings.Join(parts, ", "), where), args
}

// Returns the ID of the authenticated user, provided by auth middleware.
func userID(r *http.Request) string {
	id, _ := r.Context().Value(auth.UserIDKey).(string)
	return id
}

// Decodes a JSON request body (max 1MB) into dst.
// Responds with 400 and returns false if the body is missing or malformed.
func decodeJSON[T any](w http.ResponseWriter, r *http.Request, dst *T) bool {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
		return false
	}
	return true
}

// Same as decodeJSON, but an empty body is accepted and leaves dst untouched.
func decodeOptionalJSON[T any](w http.ResponseWriter, r *http.Request, dst *T) bool {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil && !errors.Is(err, io.EOF) {
		util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
		return false
	}
	return true
}

func isUUID(s string) bool {
	return uuidPattern.MatchString(s)
}

func oneOf(v string, allowed ...string) bool {
	for _, a := range allowed {
		if v == a {
			return true
		}
	}
	return false
}

// Whether raw is a JSON object (used for config / metadata columns).
func isJSONObject(raw json.RawMessage) bool {
	var obj map[string]json.RawMessage
	return json.Unmarshal(raw, &obj) == nil && obj != nil
}

// Returns the Postgres error code of err, or "" if it is not a Postgres error.
func pgCode(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code
	}
	return ""
}

// Logs a database error and responds with 500.
func dbError(w http.ResponseWriter, label string, err error) {
	log.Printf("%s db error: %v", label, err)
	util.ErrorResponse(w, http.StatusInternalServerError, "db error")
}

// Ensures the authenticated user is a member of the organisation and returns their role.
// Responds with 404 if the organisation doesn't exist or the user isn't a member,
// so that the existence of other organisations is never leaked.
func requireMember(w http.ResponseWriter, r *http.Request, q db.Querier, orgID string) (member, bool) {
	uid := userID(r)
	if !isUUID(orgID) || !isUUID(uid) {
		util.ErrorResponse(w, http.StatusNotFound, "organisation not found")
		return member{}, false
	}

	// $1 - Organisation ID
	// $2 - Authenticated User's ID
	var role string
	err := q.QueryRow(r.Context(), `
		SELECT role
		FROM public.organisation_members
		WHERE organisation_id = $1 AND user_id = $2
	`, orgID, uid).Scan(&role)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			util.ErrorResponse(w, http.StatusNotFound, "organisation not found")
			return member{}, false
		}
		dbError(w, "REQUIRE MEMBER", err)
		return member{}, false
	}

	return member{UserID: uid, Role: role}, true
}

// Ensures the member has one of the given roles, else responds with 403.
func requireRole(w http.ResponseWriter, m member, roles ...string) bool {
	if oneOf(m.Role, roles...) {
		return true
	}
	util.ErrorResponse(w, http.StatusForbidden, "you don't have permission to do this")
	return false
}

// Whether a row with this id exists in the table and belongs to the organisation.
// table must be a constant from this package, never user input.
func orgRowExists(ctx context.Context, q db.Querier, table, id, orgID string) (bool, error) {
	if !isUUID(id) {
		return false, nil
	}
	var exists bool
	err := q.QueryRow(ctx, fmt.Sprintf(
		`SELECT EXISTS (SELECT 1 FROM public.%s WHERE id = $1 AND organisation_id = $2)`, table,
	), id, orgID).Scan(&exists)
	return exists, err
}

// For nested resources: ensures the row belongs to the organisation, else responds with 404.
func requireOrgRow(w http.ResponseWriter, r *http.Request, q db.Querier, table, id, orgID string) bool {
	exists, err := orgRowExists(r.Context(), q, table, id, orgID)
	if err != nil {
		dbError(w, "REQUIRE ORG ROW", err)
		return false
	}
	if !exists {
		util.ErrorResponse(w, http.StatusNotFound, "not found")
		return false
	}
	return true
}

// Whether the user is a member of the organisation.
func isOrgMember(ctx context.Context, q db.Querier, orgID, uid string) (bool, error) {
	if !isUUID(uid) {
		return false, nil
	}
	var exists bool
	err := q.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM public.organisation_members
			WHERE organisation_id = $1 AND user_id = $2
		)
	`, orgID, uid).Scan(&exists)
	return exists, err
}

// Whether the connection belongs to the organisation and is a destination (jira, linear, github).
func isOrgDestination(ctx context.Context, q db.Querier, orgID, connectionID string) (bool, error) {
	if !isUUID(connectionID) {
		return false, nil
	}
	var exists bool
	err := q.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM public.connections
			WHERE id = $1 AND organisation_id = $2 AND role = 'destination'
		)
	`, connectionID, orgID).Scan(&exists)
	return exists, err
}

// Whether err means no row was found. Shared by handlers reading a single row.
func isNoRows(err error) bool {
	return errors.Is(err, pgx.ErrNoRows)
}
