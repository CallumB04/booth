package api

import (
	"context"
	"net/http"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Team colours the frontend can render (mirrors ALL_CUSTOM_APP_COLORS in frontend/src/constants/colors.ts).
var teamColors = []string{
	"blue", "green", "purple", "cyan", "orange", "slate",
	"red", "pink", "amber", "teal", "violet", "sky",
}

// Request Models

type createTeamRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Color       string `json:"color"`
}

// Using pointers to differentiate between a field not being changed
// and a field being set to an empty string.
type updateTeamRequest struct {
	Name        *string `json:"name"`
	Description *string `json:"description"`
	Color       *string `json:"color"`
}

type addTeamMemberRequest struct {
	UserID string `json:"user_id"`
}

// Queries

// Selects teams with their member counts.
// description is nullable in the db, and is sent to the client as "".
// $1 - Organisation ID
const teamDTOQuery = `
	select t.id::text, t.name, coalesce(t.description, ''), t.color, t.created_at,
		(
			select count(*)
			from public.team_members tm
			where tm.team_id = t.id
		) as member_count
	from public.teams t
	where t.organisation_id = $1`

func scanTeamDTO(row pgx.Row) (models.TeamDTO, error) {
	var team models.TeamDTO
	err := row.Scan(&team.ID, &team.Name, &team.Description, &team.Color, &team.CreatedAt, &team.MemberCount)
	return team, err
}

func fetchTeamDTO(ctx context.Context, q db.Querier, orgID, teamID string) (models.TeamDTO, error) {
	return scanTeamDTO(q.QueryRow(ctx, teamDTOQuery+` and t.id = $2`, orgID, teamID))
}

// Handlers

// Returns a list of teams within a given organisation.
func handleFetchTeams(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		// Query database for teams within this organisation.
		// $1 - Organisation ID
		rows, err := q.Query(r.Context(), teamDTOQuery+`
			order by t.created_at desc
			limit 200
		`, orgID)
		if err != nil {
			dbError(w, "FETCH TEAMS", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Append results from database query into array of teams.
		// Initialised as an empty array so the client receives [] rather than null.
		teamArr := make([]models.TeamDTO, 0)
		for rows.Next() {
			team, err := scanTeamDTO(rows)
			if err != nil {
				dbError(w, "FETCH TEAMS", err)
				return
			}
			teamArr = append(teamArr, team)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "FETCH TEAMS", err)
			return
		}

		// Send teams to client.
		util.JSONResponse(w, http.StatusOK, teamArr)
	}
}

// Creates a team within an organisation. Owners and admins only.
func handleCreateTeam(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Decode and validate request body.
		var body createTeamRequest
		if !decodeJSON(w, r, &body) {
			return
		}
		body.Name = strings.TrimSpace(body.Name)
		body.Description = strings.TrimSpace(body.Description)
		if body.Color == "" {
			body.Color = "blue"
		}

		fields := map[string]string{}
		if body.Name == "" || len(body.Name) > 80 {
			fields["name"] = "must be between 1 and 80 characters"
		}
		if len(body.Description) > 500 {
			fields["description"] = "must be 500 characters or fewer"
		}
		if !oneOf(body.Color, teamColors...) {
			fields["color"] = "must be one of " + strings.Join(teamColors, ", ")
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}

		// Insert new team into db.
		// An empty description is stored as NULL.
		// $1 - Organisation ID
		// $2 - Team name
		// $3 - Team description (optional)
		// $4 - Team colour
		var teamID string
		err := q.QueryRow(r.Context(), `
			INSERT INTO public.teams (organisation_id, name, description, color)
			VALUES ($1, $2, NULLIF($3, ''), $4)
			RETURNING id::text
		`, orgID, body.Name, body.Description, body.Color).Scan(&teamID)
		if err != nil {
			dbError(w, "CREATE TEAM", err)
			return
		}

		// Read the team back and send it to client.
		team, err := fetchTeamDTO(r.Context(), q, orgID, teamID)
		if err != nil {
			dbError(w, "CREATE TEAM", err)
			return
		}
		util.JSONResponse(w, http.StatusCreated, team)
	}
}

// Updates the name, description and/or colour of a team. Owners and admins only.
func handleUpdateTeam(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Ensure the team belongs to this organisation.
		teamID := r.PathValue("teamID")
		if !requireOrgRow(w, r, q, "teams", teamID, orgID) {
			return
		}

		// Decode request body.
		var body updateTeamRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Validate and collect the fields that were provided.
		sets := &updateSet{}
		fields := map[string]string{}
		if body.Name != nil {
			name := strings.TrimSpace(*body.Name)
			if name == "" || len(name) > 80 {
				fields["name"] = "must be between 1 and 80 characters"
			}
			sets.add("name", name)
		}
		if body.Description != nil {
			description := strings.TrimSpace(*body.Description)
			if len(description) > 500 {
				fields["description"] = "must be 500 characters or fewer"
			}
			// An empty description is stored as NULL.
			if description == "" {
				sets.add("description", nil)
			} else {
				sets.add("description", description)
			}
		}
		if body.Color != nil {
			if !oneOf(*body.Color, teamColors...) {
				fields["color"] = "must be one of " + strings.Join(teamColors, ", ")
			}
			sets.add("color", *body.Color)
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// Update team in db.
		// $1 - Team ID
		// $2 - Organisation ID
		query, args := buildUpdate("public.teams", sets, "id = $1 AND organisation_id = $2", teamID, orgID)
		if _, err := q.Exec(r.Context(), query, args...); err != nil {
			dbError(w, "UPDATE TEAM", err)
			return
		}

		// Read the team back and send it to client.
		team, err := fetchTeamDTO(r.Context(), q, orgID, teamID)
		if err != nil {
			dbError(w, "UPDATE TEAM", err)
			return
		}
		util.JSONResponse(w, http.StatusOK, team)
	}
}

// Deletes a team. Owners and admins only.
// Tickets routed to the team keep existing with no team (db: on delete set null).
func handleDeleteTeam(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Ensure the team belongs to this organisation.
		teamID := r.PathValue("teamID")
		if !requireOrgRow(w, r, q, "teams", teamID, orgID) {
			return
		}

		// $1 - Team ID
		// $2 - Organisation ID
		if _, err := q.Exec(r.Context(), `
			DELETE FROM public.teams WHERE id = $1 AND organisation_id = $2
		`, teamID, orgID); err != nil {
			dbError(w, "DELETE TEAM", err)
			return
		}

		w.WriteHeader(http.StatusNoContent)
	}
}

// Returns a list of all members in a given team.
func handleFetchTeamMembers(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		// Ensure the team belongs to this organisation.
		teamID := r.PathValue("teamID")
		if !requireOrgRow(w, r, q, "teams", teamID, orgID) {
			return
		}

		// Query database for members of this team.
		// avatar_url and country are nullable in the db, and are sent to the client as "".
		// $1 - Team's ID
		rows, err := q.Query(r.Context(), `
			SELECT
			tm.user_id::text,
			tm.created_at AS joined_at,
			up.first_name,
			up.last_name,
			COALESCE(up.avatar_url, ''),
			COALESCE(up.country, '')
			FROM public.team_members tm
			JOIN public.user_profiles up ON up.id = tm.user_id
			WHERE tm.team_id = $1
			ORDER BY lower(coalesce(up.last_name, '')), lower(coalesce(up.first_name, ''))
			LIMIT 200
		`, teamID)
		if err != nil {
			dbError(w, "FETCH TEAM MEMBERS", err)
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Append results from database query into array of members.
		// Initialised as an empty array so the client receives [] rather than null.
		memberArr := make([]models.TeamMemberDTO, 0)
		for rows.Next() {
			var member models.TeamMemberDTO

			// One scan target per selected column (6).
			if err := rows.Scan(
				&member.User.ID,
				&member.JoinedAt,
				&member.User.FirstName,
				&member.User.LastName,
				&member.User.AvatarURL,
				&member.User.Country,
			); err != nil {
				dbError(w, "FETCH TEAM MEMBERS", err)
				return
			}

			memberArr = append(memberArr, member)
		}
		if err := rows.Err(); err != nil {
			dbError(w, "FETCH TEAM MEMBERS", err)
			return
		}

		// Send members to client.
		util.JSONResponse(w, http.StatusOK, memberArr)
	}
}

// Adds an organisation member to a team. Owners and admins only.
// Adding someone who is already in the team succeeds without changing anything.
func handleAddTeamMember(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Ensure the team belongs to this organisation.
		teamID := r.PathValue("teamID")
		if !requireOrgRow(w, r, q, "teams", teamID, orgID) {
			return
		}

		// Decode request body.
		var body addTeamMemberRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// The user being added must be a member of this organisation.
		inOrg, err := isOrgMember(r.Context(), q, orgID, body.UserID)
		if err != nil {
			dbError(w, "ADD TEAM MEMBER", err)
			return
		}
		if !inOrg {
			util.ValidationResponse(w, map[string]string{"user_id": "must be a member of this organisation"})
			return
		}

		// $1 - Team ID
		// $2 - User ID
		if _, err := q.Exec(r.Context(), `
			INSERT INTO public.team_members (team_id, user_id)
			VALUES ($1, $2)
			ON CONFLICT DO NOTHING
		`, teamID, body.UserID); err != nil {
			dbError(w, "ADD TEAM MEMBER", err)
			return
		}

		// Read the team back (with its new member count) and send it to client.
		team, err := fetchTeamDTO(r.Context(), q, orgID, teamID)
		if err != nil {
			dbError(w, "ADD TEAM MEMBER", err)
			return
		}
		util.JSONResponse(w, http.StatusCreated, team)
	}
}

// Removes a member from a team. Owners and admins only.
func handleRemoveTeamMember(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Ensure the team belongs to this organisation.
		teamID := r.PathValue("teamID")
		if !requireOrgRow(w, r, q, "teams", teamID, orgID) {
			return
		}

		// Get target member's user id from request URL.
		targetID := r.PathValue("userID")
		if !isUUID(targetID) {
			util.ErrorResponse(w, http.StatusNotFound, "team member not found")
			return
		}

		// $1 - Team ID
		// $2 - User ID
		tag, err := q.Exec(r.Context(), `
			DELETE FROM public.team_members WHERE team_id = $1 AND user_id = $2
		`, teamID, targetID)
		if err != nil {
			dbError(w, "REMOVE TEAM MEMBER", err)
			return
		}
		if tag.RowsAffected() == 0 {
			util.ErrorResponse(w, http.StatusNotFound, "team member not found")
			return
		}

		w.WriteHeader(http.StatusNoContent)
	}
}
