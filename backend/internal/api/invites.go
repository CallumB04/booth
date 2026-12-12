package api

import (
	"net/http"
	"net/mail"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Request Models

type createInviteRequest struct {
	Email string `json:"email"`
	Role  string `json:"role"`
}

type acceptInviteRequest struct {
	Token string `json:"token"`
}

// Queries

const inviteColumns = `id::text, organisation_id::text, email, role, token, invited_by::text, accepted_at, expires_at, created_at`

func scanInvite(row pgx.Row) (models.OrganisationInvite, error) {
	var inv models.OrganisationInvite
	err := row.Scan(&inv.ID, &inv.OrganisationID, &inv.Email, &inv.Role, &inv.Token, &inv.InvitedBy, &inv.AcceptedAt, &inv.ExpiresAt, &inv.CreatedAt)
	return inv, err
}

// Handlers

// Returns the invites of an organisation that haven't been accepted yet
// (including expired ones, so they can be revoked and re-sent). Owners and admins only.
// ?all=1 also returns accepted invites.
func handleListInvites(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// $1 - Organisation ID
		// $2 - Whether to include accepted invites
		includeAccepted := r.URL.Query().Get("all") == "1"
		rows, err := q.Query(r.Context(), `
			SELECT `+inviteColumns+`
			FROM public.organisation_invites
			WHERE organisation_id = $1
				AND ($2 OR accepted_at IS NULL)
			ORDER BY created_at DESC
			LIMIT 200
		`, orgID, includeAccepted)
		if err != nil {
			dbError(w, "LIST INVITES", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Initialised as an empty array so the client receives [] rather than null.
		invites := make([]models.OrganisationInvite, 0)
		for rows.Next() {
			inv, err := scanInvite(rows)
			if err != nil {
				dbError(w, "LIST INVITES", err)
				return
			}
			invites = append(invites, inv)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "LIST INVITES", err)
			return
		}

		// Send invites to client.
		util.JSONResponse(w, http.StatusOK, invites)
	}
}

// Creates an invite for an email address. Owners and admins only.
// No email is sent: the invite (including its token) is returned so the
// inviter can share a link.
func handleCreateInvite(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Decode and validate request body.
		var body createInviteRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		body.Email = strings.ToLower(strings.TrimSpace(body.Email))
		if body.Role == "" {
			body.Role = string(models.RoleMember)
		}

		fields := map[string]string{}
		if addr, err := mail.ParseAddress(body.Email); err != nil || addr.Address != body.Email || len(body.Email) > 254 {
			fields["email"] = "must be a valid email address"
		}
		if !oneOf(body.Role, string(models.RoleAdmin), string(models.RoleMember)) {
			fields["role"] = "must be one of admin, member"
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}

		// Run inside a transaction so a unique violation doesn't poison the caller's transaction.
		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "CREATE INVITE", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Someone who is already a member can't be invited again.
		// $1 - Organisation ID
		// $2 - Email
		var alreadyMember bool
		if err := tx.QueryRow(r.Context(), `
			SELECT EXISTS (
				SELECT 1
				FROM auth.users u
				JOIN public.organisation_members om ON om.user_id = u.id
				WHERE om.organisation_id = $1 AND lower(u.email) = $2
			)
		`, orgID, body.Email).Scan(&alreadyMember); err != nil {
			dbError(w, "CREATE INVITE", err)
			return
		}
		if alreadyMember {
			util.ErrorResponse(w, http.StatusConflict, "this person is already a member")
			return
		}

		// An expired invite for the same email is replaced rather than blocking a new one.
		if _, err := tx.Exec(r.Context(), `
			DELETE FROM public.organisation_invites
			WHERE organisation_id = $1 AND lower(email) = $2
				AND accepted_at IS NULL AND expires_at <= now()
		`, orgID, body.Email); err != nil {
			dbError(w, "CREATE INVITE", err)
			return
		}

		// Insert new invite into db. The token and expiry come from column defaults.
		// $1 - Organisation ID
		// $2 - Email
		// $3 - Role
		// $4 - Authenticated User's ID
		inv, err := scanInvite(tx.QueryRow(r.Context(), `
			INSERT INTO public.organisation_invites (organisation_id, email, role, invited_by)
			VALUES ($1, $2, $3, $4)
			RETURNING `+inviteColumns, orgID, body.Email, body.Role, m.UserID))
		if err != nil {
			// A pending invite already exists for this email.
			if pgCode(err) == pgUniqueViolation {
				util.ErrorResponse(w, http.StatusConflict, "a pending invite already exists for this email")
				return
			}
			dbError(w, "CREATE INVITE", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "CREATE INVITE", err)
			return
		}

		// Send created invite to client.
		util.JSONResponse(w, http.StatusCreated, inv)
	}
}

// Revokes an invite that hasn't been accepted. Owners and admins only.
func handleRevokeInvite(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		inviteID := r.PathValue("inviteID")
		if !isUUID(inviteID) {
			util.ErrorResponse(w, http.StatusNotFound, "invite not found")
			return
		}

		// $1 - Invite ID
		// $2 - Organisation ID
		tag, err := q.Exec(r.Context(), `
			DELETE FROM public.organisation_invites
			WHERE id = $1 AND organisation_id = $2 AND accepted_at IS NULL
		`, inviteID, orgID)
		if err != nil {
			dbError(w, "REVOKE INVITE", err)
			return
		}
		if tag.RowsAffected() == 0 {
			util.ErrorResponse(w, http.StatusNotFound, "invite not found")
			return
		}

		w.WriteHeader(http.StatusNoContent)
	}
}

// Describes the invite behind a token, so the accept page can say what is being joined
// before anything happens. Any authenticated user: holding the token is what authorises
// seeing it (as it is for accepting). 404 for a token that doesn't exist.
func handlePreviewInvite(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		token := strings.TrimSpace(r.PathValue("token"))
		if token == "" {
			util.ErrorResponse(w, http.StatusNotFound, "invite not found")
			return
		}

		// The inviter's name is empty if they have since been deleted or never set one.
		// $1 - Invite token
		var preview models.InvitePreviewDTO
		err := q.QueryRow(r.Context(), `
			SELECT o.name, i.role, i.email,
				i.expires_at <= now(), i.accepted_at IS NOT NULL,
				btrim(COALESCE(up.first_name, '') || ' ' || COALESCE(up.last_name, ''))
			FROM public.organisation_invites i
			JOIN public.organisations o ON o.id = i.organisation_id
			LEFT JOIN public.user_profiles up ON up.id = i.invited_by
			WHERE i.token = $1
		`, token).Scan(&preview.OrganisationName, &preview.Role, &preview.Email,
			&preview.Expired, &preview.Accepted, &preview.InvitedByName)
		if err != nil {
			if isNoRows(err) {
				util.ErrorResponse(w, http.StatusNotFound, "invite not found")
				return
			}
			dbError(w, "PREVIEW INVITE", err)
			return
		}

		// Send invite preview to client.
		util.JSONResponse(w, http.StatusOK, preview)
	}
}

// Accepts an invite on behalf of the authenticated user, adding them to the
// organisation, and returns the organisation.
// Holding the token is what authorises joining; the invite's email isn't compared
// against the user's email.
func handleAcceptInvite(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Decode and validate request body.
		var body acceptInviteRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		body.Token = strings.TrimSpace(body.Token)
		if body.Token == "" {
			util.ValidationResponse(w, map[string]string{"token": "required"})
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "ACCEPT INVITE", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Lock the invite so it can only be accepted once.
		// $1 - Invite token
		var (
			inviteID, orgID, role string
			invitedBy             *string
			accepted, expired     bool
		)
		err = tx.QueryRow(r.Context(), `
			SELECT id::text, organisation_id::text, role, invited_by::text,
				accepted_at IS NOT NULL, expires_at <= now()
			FROM public.organisation_invites
			WHERE token = $1
			FOR UPDATE
		`, body.Token).Scan(&inviteID, &orgID, &role, &invitedBy, &accepted, &expired)
		if err != nil {
			if isNoRows(err) {
				util.ErrorResponse(w, http.StatusNotFound, "invite not found")
				return
			}
			dbError(w, "ACCEPT INVITE", err)
			return
		}
		if accepted {
			util.ErrorResponse(w, http.StatusConflict, "this invite has already been used")
			return
		}
		if expired {
			util.ErrorResponse(w, http.StatusConflict, "this invite has expired")
			return
		}

		// Add the user to the organisation. If they are already a member, their role is kept.
		// $1 - Organisation ID
		// $2 - Authenticated User's ID
		// $3 - Role from the invite
		// $4 - User who created the invite
		tag, err := tx.Exec(r.Context(), `
			INSERT INTO public.organisation_members (organisation_id, user_id, role, invited_by)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (organisation_id, user_id) DO NOTHING
		`, orgID, uid, role, invitedBy)
		if err != nil {
			dbError(w, "ACCEPT INVITE", err)
			return
		}

		// Mark the invite as used.
		if _, err := tx.Exec(r.Context(), `
			UPDATE public.organisation_invites SET accepted_at = now() WHERE id = $1
		`, inviteID); err != nil {
			dbError(w, "ACCEPT INVITE", err)
			return
		}

		// Read the organisation back as the new member sees it.
		org, err := fetchOrganisationDTO(r.Context(), tx, orgID, uid)
		if err != nil {
			dbError(w, "ACCEPT INVITE", err)
			return
		}

		// Tell the user they joined (only if they weren't already a member).
		if tag.RowsAffected() > 0 {
			if _, err := tx.Exec(r.Context(), `
				INSERT INTO public.notifications (user_id, type, description)
				VALUES ($1, 'org-invite', $2)
			`, uid, "You joined "+org.Name); err != nil {
				dbError(w, "ACCEPT INVITE", err)
				return
			}
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "ACCEPT INVITE", err)
			return
		}

		// Send joined organisation to client.
		util.JSONResponse(w, http.StatusOK, org)
	}
}
