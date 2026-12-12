package api

import (
	"errors"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Request Models

// Using pointers to differentiate between the user not wanting to change a value...
// and wanting to set a value to an empty string.
// avatar_url can also be null (or "") to remove the picture.
type updateUserProfileRequest struct {
	FirstName *string          `json:"first_name"`
	LastName  *string          `json:"last_name"`
	AvatarURL optional[string] `json:"avatar_url"`
	Country   *string          `json:"country"`
}

// Maximum length of a stored avatar URL.
const maxAvatarURLLength = 1000

// The public URL prefix of the avatars storage bucket of this project:
// ${SUPABASE_URL}/storage/v1/object/public/avatars/
func avatarURLPrefix() string {
	return strings.TrimRight(os.Getenv("SUPABASE_URL"), "/") + "/storage/v1/object/public/avatars/"
}

// Whether raw is a public URL of an object in the given user's folder of the avatars
// bucket (avatars/{userID}/...). Pictures anywhere else, including other people's folders
// and other hosts, are refused, so a profile can only point at a picture its owner uploaded.
func validAvatarURL(raw, userID string) bool {
	if os.Getenv("SUPABASE_URL") == "" || len(raw) > maxAvatarURLLength {
		return false
	}
	prefix := avatarURLPrefix() + userID + "/"
	if !strings.HasPrefix(raw, prefix) {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.RawQuery != "" || u.Fragment != "" {
		return false
	}
	name := strings.TrimPrefix(raw, prefix)
	return name != "" && !strings.Contains(name, "/") && !strings.Contains(name, "..") && !strings.Contains(name, "%")
}

// Columns returned for a user profile.
// avatar_url and country are nullable in the db, and are sent to the client as "".
const profileColumns = `id::text, first_name, last_name, COALESCE(avatar_url, ''), COALESCE(country, ''), created_at`

// Handlers
func handleFetchUserProfile(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Create empty object for user profile
		var profile models.UserProfile

		// Query database for user profile owned by this user.
		// $1 - Authenticated User's ID
		err := q.QueryRow(r.Context(), `
			SELECT `+profileColumns+`
			FROM public.user_profiles
			WHERE id = $1
			LIMIT 1
		`, uid).Scan(&profile.ID, &profile.FirstName, &profile.LastName, &profile.AvatarURL, &profile.Country, &profile.CreatedAt)

		if err != nil {
			// User profile not found error
			if errors.Is(err, pgx.ErrNoRows) {
				util.ErrorResponse(w, http.StatusNotFound, "profile not found")
				return
			}

			// Other error
			dbError(w, "FETCH PROFILE", err)
			return
		}

		// return user profile to client
		util.JSONResponse(w, http.StatusOK, profile)
	}
}

func handleUpdateUserProfile(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Decode request body into request object
		var req updateUserProfileRequest
		if !decodeJSON(w, r, &req) {
			return
		}

		// Collect the fields that were provided.
		sets := &updateSet{}
		if req.FirstName != nil {
			sets.add("first_name", *req.FirstName)
		}
		if req.LastName != nil {
			sets.add("last_name", *req.LastName)
		}
		if req.AvatarURL.Set {
			// null or "" removes the picture; anything else must be in this user's avatars folder.
			avatar := ""
			if req.AvatarURL.Value != nil {
				avatar = strings.TrimSpace(*req.AvatarURL.Value)
			}
			if avatar == "" {
				sets.add("avatar_url", nil)
			} else if !validAvatarURL(avatar, uid) {
				util.ValidationResponse(w, map[string]string{
					"avatar_url": "must be a picture uploaded to this project's avatars storage, in your own folder",
				})
				return
			} else {
				sets.add("avatar_url", avatar)
			}
		}
		if req.Country != nil {
			sets.add("country", *req.Country)
		}

		// Return error if no valid profile changes were provided
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// Build query to update profile in db
		// $1 - Authenticated User's ID
		query, args := buildUpdate("public.user_profiles", sets, "id = $1", uid)
		query += " RETURNING " + profileColumns

		// Update user profile in db and receive new user object
		var profile models.UserProfile
		err := q.QueryRow(r.Context(), query, args...).Scan(
			&profile.ID,
			&profile.FirstName,
			&profile.LastName,
			&profile.AvatarURL,
			&profile.Country,
			&profile.CreatedAt,
		)

		if err != nil {
			// User profile not found error
			if errors.Is(err, pgx.ErrNoRows) {
				util.ErrorResponse(w, http.StatusNotFound, "profile not found")
				return
			}

			// Other error
			dbError(w, "UPDATE PROFILE", err)
			return
		}

		// Return updated user profile to client
		util.JSONResponse(w, http.StatusOK, profile)
	}
}
