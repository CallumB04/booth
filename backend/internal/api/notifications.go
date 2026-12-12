package api

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/CallumB04/ticket-system/backend/internal/db"
	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/CallumB04/ticket-system/backend/internal/util"
	"github.com/jackc/pgx/v5"
)

// Display names of the destination providers, for notification text.
var providerNames = map[string]string{"jira": "Jira", "linear": "Linear", "github": "GitHub"}

// Inserts a notification for a user. Must match the type check constraint on public.notifications.
func insertNotification(ctx context.Context, q db.Querier, userID, notiType, description string) error {
	// $1 - User ID
	// $2 - Notification type
	// $3 - Description
	_, err := q.Exec(ctx, `
		INSERT INTO public.notifications (user_id, type, description)
		VALUES ($1, $2, $3)
	`, userID, notiType, description)
	return err
}

// Tells the requester of a ticket's request that it was sent, and where to.
// Nothing is sent if the requester sent it themselves, or no longer exists.
func notifyTicketSent(ctx context.Context, q db.Querier, ticket models.Ticket, senderID string) error {
	// The request is named by its title, or by the start of what was asked when it has none.
	// $1 - Request ID
	// $2 - Destination connection ID (optional)
	var (
		requesterID *string
		name        string
		provider    *string
	)
	err := q.QueryRow(ctx, `
		SELECT r.requester_id::text,
			COALESCE(NULLIF(btrim(r.title), ''), left(r.raw_input, 60)),
			(SELECT c.provider FROM public.connections c WHERE c.id = $2)
		FROM public.requests r
		WHERE r.id = $1
	`, ticket.RequestID, ticket.DestinationConnectionID).Scan(&requesterID, &name, &provider)
	if err != nil {
		return err
	}
	if requesterID == nil || *requesterID == senderID {
		return nil
	}

	destination := "its destination"
	if provider != nil {
		destination = *provider
		if display, ok := providerNames[*provider]; ok {
			destination = display
		}
	}
	return insertNotification(ctx, q, *requesterID, models.NotificationTicketSent,
		fmt.Sprintf("Your request \u201c%s\u201d was sent to %s", name, destination))
}

// Handlers

func handleFetchNotifications(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Query database for notifications assigned to this user.
		// Order notifications in descending order of creation date (newest first)
		// $1 - Authenticated User's ID
		rows, err := q.Query(r.Context(), `
			SELECT id::text, type, description, read, archived, created_at
			FROM public.notifications
			WHERE user_id = $1
			ORDER BY created_at DESC
			LIMIT 200
		`, uid)
		if err != nil {
			util.ErrorResponse(w, http.StatusInternalServerError, "error fetching notifications")
			return
		}

		// Close db rows after responding to client.
		defer rows.Close()

		// Append results from database query into array of notifications.
		// Initialised as an empty array so the client receives [] rather than null.
		notifications := make([]models.Notification, 0)
		for rows.Next() {
			var (
				id          string
				notiType    string // cant use 'type' due to existing keyword
				description string
				read        bool
				archived    bool
				createdAt   time.Time
			)

			if err := rows.Scan(&id, &notiType, &description, &read, &archived, &createdAt); err != nil {
				util.ErrorResponse(w, http.StatusInternalServerError, "error reading notifications")
				return
			}

			notifications = append(notifications, models.Notification{
				ID:          id,
				Type:        notiType,
				Description: description,
				Read:        read,
				Archived:    archived,
				CreatedAt:   createdAt,
			})
		}

		// Send notifications to client
		util.JSONResponse(w, http.StatusOK, notifications)
	}
}

func handleMarkNotificationRead(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Get notification id from request URL
		notificationID := r.PathValue("notificationID")
		if !isUUID(notificationID) {
			util.ErrorResponse(w, http.StatusNotFound, "notification not found")
			return
		}

		var notification models.Notification

		// Update notification in database
		// $1 - Notification ID
		// $2 - Authenticated User's ID
		err := q.QueryRow(r.Context(), `
			UPDATE public.notifications
			SET read = TRUE
			WHERE id = $1 AND user_id = $2
			RETURNING id::text, type, description, read, archived, created_at
		`, notificationID, uid).Scan(&notification.ID, &notification.Type, &notification.Description, &notification.Read, &notification.Archived, &notification.CreatedAt)

		if err != nil {
			// Notification not found
			if errors.Is(err, pgx.ErrNoRows) {
				util.ErrorResponse(w, http.StatusNotFound, "notification not found")
				return
			}

			// Other error
			util.ErrorResponse(w, http.StatusInternalServerError, "error marking notification as read")
			return
		}

		// Send notification to client
		util.JSONResponse(w, http.StatusOK, notification)
	}
}

func handleArchiveNotification(q db.Querier) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get user ID of authenticated user, provided by middleware.
		uid := userID(r)

		// Get notification id from request URL
		notificationID := r.PathValue("notificationID")
		if !isUUID(notificationID) {
			util.ErrorResponse(w, http.StatusNotFound, "notification not found")
			return
		}

		var notification models.Notification

		// Update notification in database
		// $1 - Notification ID
		// $2 - Authenticated User's ID
		err := q.QueryRow(r.Context(), `
			UPDATE public.notifications
			SET archived = TRUE
			WHERE id = $1 AND user_id = $2
			RETURNING id::text, type, description, read, archived, created_at
		`, notificationID, uid).Scan(&notification.ID, &notification.Type, &notification.Description, &notification.Read, &notification.Archived, &notification.CreatedAt)

		if err != nil {
			// Notification not found
			if errors.Is(err, pgx.ErrNoRows) {
				util.ErrorResponse(w, http.StatusNotFound, "notification not found")
				return
			}

			// Other error
			util.ErrorResponse(w, http.StatusInternalServerError, "error archiving notification")
			return
		}

		// Send notification to client
		util.JSONResponse(w, http.StatusOK, notification)
	}
}
