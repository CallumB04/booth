package api

import (
	"context"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Request Models

type createOrganisationRequest struct {
	Name    string `json:"name"`
	LogoURL string `json:"logo_url"`
}

// Using pointers to differentiate between a field not being changed
// and a field being set to an empty string.
type updateOrganisationRequest struct {
	Name         *string `json:"name"`
	LogoURL      *string `json:"logo_url"`
	TicketPrefix *string `json:"ticket_prefix"`
}

// A ticket prefix: 2-5 uppercase letters or digits, starting with a letter (ACM, NW, Q4OPS).
// Mirrors the organisations_ticket_prefix_format check constraint.
var ticketPrefixPattern = regexp.MustCompile(`^[A-Z][A-Z0-9]{1,4}$`)

type updateMemberRoleRequest struct {
	Role string `json:"role"`
}

// Queries

// Selects an organisation together with the given user's role and the member count.
// logo_url and created_by are nullable in the db, and are sent to the client as "".
// $1 - User's ID
const organisationDTOQuery = `
	select o.id::text, o.name, coalesce(o.logo_url, ''), o.ticket_prefix, o.ticket_counter + 1, coalesce(o.created_by::text, ''), o.created_at,
		om.role,
		(
			select count(*)
			from public.organisation_members m
			where m.organisation_id = o.id
		) as member_count
	from public.organisations o
	join public.organisation_members om
		on om.organisation_id = o.id
	where om.user_id = $1`

func scanOrganisationDTO(row pgx.Row) (models.OrganisationDTO, error) {
	var org models.OrganisationDTO
	err := row.Scan(&org.ID, &org.Name, &org.LogoURL, &org.TicketPrefix, &org.NextTicketNumber, &org.CreatedBy, &org.CreatedAt, &org.Role, &org.MemberCount)
	return org, err
}

// Returns one organisation as seen by the given user (who must be a member).
func fetchOrganisationDTO(ctx context.Context, q db.Querier, orgID, uid string) (models.OrganisationDTO, error) {
	return scanOrganisationDTO(q.QueryRow(ctx, organisationDTOQuery+` and o.id = $2`, uid, orgID))
}

// Selects members of an organisation with their profiles and email addresses.
// The email lives in auth.users, which the backend can read because it connects as postgres.
// $1 - Organisation's ID
const organisationMemberQuery = `
	SELECT
	om.user_id::text,
	om.role,
	om.created_at as joined_at,
	up.first_name,
	up.last_name,
	COALESCE(up.avatar_url, ''),
	COALESCE(up.country, ''),
	COALESCE(au.email, '')
	FROM public.organisation_members om
	JOIN public.user_profiles up ON up.id = om.user_id
	LEFT JOIN auth.users au ON au.id = om.user_id
	WHERE om.organisation_id = $1`

func scanOrganisationMemberDTO(row pgx.Row) (models.OrganisationMemberDTO, error) {
	var (
		m        models.OrganisationMemberDTO
		joinedAt time.Time
	)
	err := row.Scan(&m.User.ID, &m.Role, &joinedAt, &m.User.FirstName, &m.User.LastName, &m.User.AvatarURL, &m.User.Country, &m.Email)
	m.JoinedAt = joinedAt
	return m, err
}

// Number of owners in an organisation. Used to protect the last owner.
func countOwners(ctx context.Context, q db.Querier, orgID string) (int, error) {
	var owners int
	err := q.QueryRow(ctx, `
		SELECT count(*) FROM public.organisation_members
		WHERE organisation_id = $1 AND role = 'owner'
	`, orgID).Scan(&owners)
	return owners, err
}

// Handlers

// Returns a list of organisations that the authenticated user is a member within.
// Each organisation includes the authenticated user's role.
func handleFetchOrganisations(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Query database for organisations this user is a member within.
		// $1 - Authenticated User's ID
		rows, err := q.Query(r.Context(), organisationDTOQuery+`
			order by o.created_at desc
			limit 200
		`, uid)
		if err != nil {
			dbError(w, "FETCH ORGS", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Append results from database query into array of organisations.
		// Initialised as an empty array so the client receives [] rather than null.
		orgArr := make([]models.OrganisationDTO, 0)
		for rows.Next() {
			org, err := scanOrganisationDTO(rows)
			if err != nil {
				dbError(w, "FETCH ORGS", err)
				return
			}
			orgArr = append(orgArr, org)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "FETCH ORGS", err)
			return
		}

		// Send organisations to client.
		util.JSONResponse(w, http.StatusOK, orgArr)
	}
}

// Creates a new organisation, owned by the authenicated user, and returns the organisation.
func handleCreateOrganisation(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Decode request body into request struct.
		var body createOrganisationRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Remove whitespace from organisation name provided and ensure it's not empty.
		body.Name = strings.TrimSpace(body.Name)
		if body.Name == "" {
			util.ErrorResponse(w, http.StatusBadRequest, "missing name")
			return
		}

		// Insert new organisation into db.
		// An omitted logo is stored as NULL rather than an empty string.
		// $1 - Organisation name
		// $2 - Organisation Logo URL (optional)
		// $3 - Authenticated User's ID
		var orgID string
		err := q.QueryRow(r.Context(), `
			INSERT INTO public.organisations (name, logo_url, created_by)
			VALUES ($1, NULLIF($2, ''), $3)
			RETURNING id::text
		`, body.Name, strings.TrimSpace(body.LogoURL), uid).Scan(&orgID)
		if err != nil {
			dbError(w, "CREATE ORG", err)
			return
		}

		// NOTE: Supabase triggers handle adding the creator as an owner in the
		// organisation_members table, and creating the organisation_settings row.

		// Read the organisation back, including the creator's role and member count.
		org, err := fetchOrganisationDTO(r.Context(), q, orgID, uid)
		if err != nil {
			dbError(w, "CREATE ORG", err)
			return
		}

		// Send created organisation to client.
		util.JSONResponse(w, http.StatusCreated, org)
	}
}

// Updates the name, logo and/or ticket prefix of an organisation. Owners and admins only.
// The prefix is trimmed and uppercased; changing it changes how every ticket key of the
// organisation is displayed (numbers stay the same).
func handleUpdateOrganisation(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Decode request body into request struct.
		var body updateOrganisationRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Validate and collect the fields that were provided.
		sets := &updateSet{}
		fields := map[string]string{}
		if body.Name != nil {
			name := strings.TrimSpace(*body.Name)
			if name == "" || len(name) > 100 {
				fields["name"] = "must be between 1 and 100 characters"
			}
			sets.add("name", name)
		}
		if body.LogoURL != nil {
			// An empty logo is stored as NULL.
			logo := strings.TrimSpace(*body.LogoURL)
			if logo == "" {
				sets.add("logo_url", nil)
			} else {
				sets.add("logo_url", logo)
			}
		}
		if body.TicketPrefix != nil {
			prefix := strings.ToUpper(strings.TrimSpace(*body.TicketPrefix))
			if !ticketPrefixPattern.MatchString(prefix) {
				fields["ticket_prefix"] = "must be 2 to 5 letters or digits, starting with a letter"
			}
			sets.add("ticket_prefix", prefix)
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// Update organisation in db.
		// $1 - Organisation's ID
		query, args := buildUpdate("public.organisations", sets, "id = $1", orgID)
		if _, err := q.Exec(r.Context(), query, args...); err != nil {
			dbError(w, "UPDATE ORG", err)
			return
		}

		// Read the organisation back and send it to client.
		org, err := fetchOrganisationDTO(r.Context(), q, orgID, m.UserID)
		if err != nil {
			dbError(w, "UPDATE ORG", err)
			return
		}
		util.JSONResponse(w, http.StatusOK, org)
	}
}

// Returns a list of all members in a given organisation.
func handleFetchOrganisationMembers(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member,
		// before reading anything about the organisation.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		// Query database for members of this organisation.
		// $1 - Organisation's ID
		rows, err := q.Query(r.Context(), organisationMemberQuery+`
			ORDER BY lower(coalesce(up.last_name, '')), lower(coalesce(up.first_name, ''))
			LIMIT 200
		`, orgID)
		if err != nil {
			dbError(w, "FETCH ORG MEMBERS", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Append results from database query into array of members.
		// Initialised as an empty array so the client receives [] rather than null.
		memberArr := make([]models.OrganisationMemberDTO, 0)
		for rows.Next() {
			member, err := scanOrganisationMemberDTO(rows)
			if err != nil {
				dbError(w, "FETCH ORG MEMBERS", err)
				return
			}
			memberArr = append(memberArr, member)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "FETCH ORG MEMBERS", err)
			return
		}

		// Send members to client.
		util.JSONResponse(w, http.StatusOK, memberArr)
	}
}

// Changes the role of a member. Owners only. The last owner can't be demoted.
func handleUpdateMemberRole(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, string(models.RoleOwner)) {
			return
		}

		// Get target member's user id from request URL.
		targetID := r.PathValue("userID")
		if !isUUID(targetID) {
			util.ErrorResponse(w, http.StatusNotFound, "member not found")
			return
		}

		// Decode and validate request body.
		var body updateMemberRoleRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		if !oneOf(body.Role, string(models.RoleOwner), string(models.RoleAdmin), string(models.RoleMember)) {
			util.ValidationResponse(w, map[string]string{"role": "must be one of owner, admin, member"})
			return
		}

		// Run the check and the update together, so two owners can't demote each other at once.
		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "UPDATE MEMBER ROLE", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Lock the organisation's member rows and read the target's current role.
		// $1 - Organisation's ID
		// $2 - Target User's ID
		var currentRole string
		err = tx.QueryRow(r.Context(), `
			SELECT role FROM public.organisation_members
			WHERE organisation_id = $1 AND user_id = $2
			FOR UPDATE
		`, orgID, targetID).Scan(&currentRole)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				util.ErrorResponse(w, http.StatusNotFound, "member not found")
				return
			}
			dbError(w, "UPDATE MEMBER ROLE", err)
			return
		}

		// Never demote the last owner.
		if currentRole == string(models.RoleOwner) && body.Role != string(models.RoleOwner) {
			owners, err := countOwners(r.Context(), tx, orgID)
			if err != nil {
				dbError(w, "UPDATE MEMBER ROLE", err)
				return
			}
			if owners <= 1 {
				util.ErrorResponse(w, http.StatusConflict, "an organisation must have at least one owner")
				return
			}
		}

		// $1 - Organisation's ID
		// $2 - Target User's ID
		// $3 - New role
		if _, err := tx.Exec(r.Context(), `
			UPDATE public.organisation_members SET role = $3
			WHERE organisation_id = $1 AND user_id = $2
		`, orgID, targetID, body.Role); err != nil {
			dbError(w, "UPDATE MEMBER ROLE", err)
			return
		}

		// Read the member back with their profile.
		updated, err := scanOrganisationMemberDTO(tx.QueryRow(r.Context(), organisationMemberQuery+` AND om.user_id = $2`, orgID, targetID))
		if err != nil {
			dbError(w, "UPDATE MEMBER ROLE", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "UPDATE MEMBER ROLE", err)
			return
		}

		// Send updated member to client.
		util.JSONResponse(w, http.StatusOK, updated)
	}
}

// Removes a member from an organisation.
// Owners and admins can remove others (only an owner can remove an owner);
// any member can remove themselves. The last owner can't be removed.
func handleRemoveMember(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok {
			return
		}

		// Get target member's user id from request URL.
		targetID := r.PathValue("userID")
		if !isUUID(targetID) {
			util.ErrorResponse(w, http.StatusNotFound, "member not found")
			return
		}

		// Removing someone else requires owner or admin.
		isSelf := targetID == m.UserID
		if !isSelf && !requireRole(w, m, adminRoles...) {
			return
		}

		tx, err := q.Begin(r.Context())
		if err != nil {
			dbError(w, "REMOVE MEMBER", err)
			return
		}
		defer tx.Rollback(r.Context())

		// Lock and read the target's current role.
		// $1 - Organisation's ID
		// $2 - Target User's ID
		var targetRole string
		err = tx.QueryRow(r.Context(), `
			SELECT role FROM public.organisation_members
			WHERE organisation_id = $1 AND user_id = $2
			FOR UPDATE
		`, orgID, targetID).Scan(&targetRole)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				util.ErrorResponse(w, http.StatusNotFound, "member not found")
				return
			}
			dbError(w, "REMOVE MEMBER", err)
			return
		}

		if targetRole == string(models.RoleOwner) {
			// Admins can't remove owners.
			if !isSelf && m.Role != string(models.RoleOwner) {
				util.ErrorResponse(w, http.StatusForbidden, "only an owner can remove an owner")
				return
			}

			// Never remove the last owner.
			owners, err := countOwners(r.Context(), tx, orgID)
			if err != nil {
				dbError(w, "REMOVE MEMBER", err)
				return
			}
			if owners <= 1 {
				util.ErrorResponse(w, http.StatusConflict, "an organisation must have at least one owner")
				return
			}
		}

		// Remove the user from this organisation's teams, then from the organisation.
		// $1 - Organisation's ID
		// $2 - Target User's ID
		if _, err := tx.Exec(r.Context(), `
			DELETE FROM public.team_members tm
			USING public.teams t
			WHERE t.id = tm.team_id AND t.organisation_id = $1 AND tm.user_id = $2
		`, orgID, targetID); err != nil {
			dbError(w, "REMOVE MEMBER", err)
			return
		}
		if _, err := tx.Exec(r.Context(), `
			DELETE FROM public.organisation_members
			WHERE organisation_id = $1 AND user_id = $2
		`, orgID, targetID); err != nil {
			dbError(w, "REMOVE MEMBER", err)
			return
		}

		if err := tx.Commit(r.Context()); err != nil {
			dbError(w, "REMOVE MEMBER", err)
			return
		}

		w.WriteHeader(http.StatusNoContent)
	}
}
