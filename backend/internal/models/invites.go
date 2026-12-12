package models

import "time"

// Database Models

// An invitation for an email address to join an organisation.
// No email is sent; the token is returned to the inviter to share as a link.
type OrganisationInvite struct {
	ID             string     `json:"id"`
	OrganisationID string     `json:"organisation_id"`
	Email          string     `json:"email"`
	Role           string     `json:"role"` // admin / member
	Token          string     `json:"token"`
	InvitedBy      *string    `json:"invited_by"` // user id
	AcceptedAt     *time.Time `json:"accepted_at"`
	ExpiresAt      time.Time  `json:"expires_at"`
	CreatedAt      time.Time  `json:"created_at"`
}

// Data Transfer Objects (for sending data to frontend)

// What someone holding an invite token is shown before accepting it.
type InvitePreviewDTO struct {
	OrganisationName string `json:"organisation_name"`
	Role             string `json:"role"` // admin / member
	Email            string `json:"email"`
	Expired          bool   `json:"expired"`
	Accepted         bool   `json:"accepted"`
	InvitedByName    string `json:"invited_by_name"` // "" if the inviter no longer exists
}
