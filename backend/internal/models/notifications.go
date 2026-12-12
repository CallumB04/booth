package models

import "time"

type Notification struct {
	ID          string    `json:"id"`
	Type        string    `json:"type"` // one of the Notification* constants below
	Description string    `json:"description"`
	Read        bool      `json:"read"`
	Archived    bool      `json:"archived"`
	CreatedAt   time.Time `json:"created_at"`
}

// Notification types (must match the check constraint on public.notifications.type).
const (
	NotificationWelcome           = "welcome"
	NotificationOrgInvite         = "org-invite"
	NotificationTicketNeedsReview = "ticket-needs-review"
	NotificationTicketSent        = "ticket-sent"
	NotificationRequestReady      = "request-ready"
)
