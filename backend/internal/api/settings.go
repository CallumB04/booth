package api

import (
	"context"
	"net/http"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Request Models

// Pointers differentiate between a field not being changed and a zero value.
// default_destination_connection_id can also be set to null, to clear it.
type updateSettingsRequest struct {
	ApprovalThreshold              *float64         `json:"approval_threshold"`
	AutoSend                       *bool            `json:"auto_send"`
	Tone                           *string          `json:"tone"`
	TicketTemplate                 *string          `json:"ticket_template"`
	DefaultDestinationConnectionID optional[string] `json:"default_destination_connection_id"`
	// true dismisses the setup checklist (stores the current time), false brings it back.
	OnboardingDismissed *bool `json:"onboarding_dismissed"`
}

// Queries

const settingsColumns = `organisation_id::text, approval_threshold::float8, auto_send, tone, ticket_template,
	default_destination_connection_id::text, onboarding_dismissed_at, created_at, updated_at`

func scanSettings(row pgx.Row) (models.OrganisationSettings, error) {
	var s models.OrganisationSettings
	err := row.Scan(&s.OrganisationID, &s.ApprovalThreshold, &s.AutoSend, &s.Tone, &s.TicketTemplate,
		&s.DefaultDestinationConnectionID, &s.OnboardingDismissedAt, &s.CreatedAt, &s.UpdatedAt)
	return s, err
}

// Returns the settings of an organisation.
// The row is normally created by a db trigger; if it is missing it is created with defaults.
func fetchSettings(ctx context.Context, q db.Querier, orgID string) (models.OrganisationSettings, error) {
	// $1 - Organisation ID
	const query = `SELECT ` + settingsColumns + ` FROM public.organisation_settings WHERE organisation_id = $1`

	settings, err := scanSettings(q.QueryRow(ctx, query, orgID))
	if !isNoRows(err) {
		return settings, err
	}

	// No settings row yet: create it with column defaults and read it back.
	if _, err := q.Exec(ctx, `
		INSERT INTO public.organisation_settings (organisation_id)
		VALUES ($1)
		ON CONFLICT DO NOTHING
	`, orgID); err != nil {
		return models.OrganisationSettings{}, err
	}
	return scanSettings(q.QueryRow(ctx, query, orgID))
}

// Handlers

// Returns the settings of an organisation. Any member can read them.
func handleFetchSettings(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is a member.
		orgID := r.PathValue("orgID")
		if _, ok := requireMember(w, r, q, orgID); !ok {
			return
		}

		settings, err := fetchSettings(r.Context(), q, orgID)
		if err != nil {
			dbError(w, "FETCH SETTINGS", err)
			return
		}

		// Send settings to client.
		util.JSONResponse(w, http.StatusOK, settings)
	}
}

// Updates the settings of an organisation. Owners and admins only.
func handleUpdateSettings(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get organisation id from request URL and ensure the user is an owner or admin.
		orgID := r.PathValue("orgID")
		m, ok := requireMember(w, r, q, orgID)
		if !ok || !requireRole(w, m, adminRoles...) {
			return
		}

		// Decode request body.
		var body updateSettingsRequest
		if !decodeJSON(w, r, &body) {
			return
		}

		// Validate and collect the fields that were provided.
		sets := &updateSet{}
		fields := map[string]string{}
		if body.ApprovalThreshold != nil {
			if *body.ApprovalThreshold < 0 || *body.ApprovalThreshold > 1 {
				fields["approval_threshold"] = "must be between 0 and 1"
			}
			sets.add("approval_threshold", *body.ApprovalThreshold)
		}
		if body.AutoSend != nil {
			sets.add("auto_send", *body.AutoSend)
		}
		if body.Tone != nil {
			if !oneOf(*body.Tone, models.ToneNeutral, models.ToneConcise, models.ToneFriendly, models.ToneFormal) {
				fields["tone"] = "must be one of neutral, concise, friendly, formal"
			}
			sets.add("tone", *body.Tone)
		}
		if body.TicketTemplate != nil {
			if len(*body.TicketTemplate) > 20000 {
				fields["ticket_template"] = "must be 20000 characters or fewer"
			}
			sets.add("ticket_template", *body.TicketTemplate)
		}
		if body.DefaultDestinationConnectionID.Set {
			id := body.DefaultDestinationConnectionID.Value
			if id != nil {
				// The connection must belong to this organisation and be a destination.
				valid, err := isOrgDestination(r.Context(), q, orgID, *id)
				if err != nil {
					dbError(w, "UPDATE SETTINGS", err)
					return
				}
				if !valid {
					fields["default_destination_connection_id"] = "must be a destination connection in this organisation"
				}
			}
			sets.add("default_destination_connection_id", id)
		}
		if body.OnboardingDismissed != nil {
			if *body.OnboardingDismissed {
				sets.addRaw("onboarding_dismissed_at = now()")
			} else {
				sets.addRaw("onboarding_dismissed_at = NULL")
			}
		}
		if len(fields) > 0 {
			util.ValidationResponse(w, fields)
			return
		}
		if sets.empty() {
			util.ErrorResponse(w, http.StatusBadRequest, "invalid request body")
			return
		}

		// Ensure the settings row exists (it is normally created by a db trigger).
		if _, err := fetchSettings(r.Context(), q, orgID); err != nil {
			dbError(w, "UPDATE SETTINGS", err)
			return
		}

		// Update settings in db.
		// $1 - Organisation ID
		query, args := buildUpdate("public.organisation_settings", sets, "organisation_id = $1", orgID)
		if _, err := q.Exec(r.Context(), query, args...); err != nil {
			dbError(w, "UPDATE SETTINGS", err)
			return
		}

		// Read the settings back and send them to client.
		settings, err := fetchSettings(r.Context(), q, orgID)
		if err != nil {
			dbError(w, "UPDATE SETTINGS", err)
			return
		}
		util.JSONResponse(w, http.StatusOK, settings)
	}
}
