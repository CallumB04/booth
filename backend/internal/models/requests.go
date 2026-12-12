package models

import "time"

// Database Models

// A non-technical ask, as it was received.
type Request struct {
	ID             string    `json:"id"`
	OrganisationID string    `json:"organisation_id"`
	RequesterID    *string   `json:"requester_id"` // user id, null if the user was deleted
	Source         string    `json:"source"`       // web / slack / teams / cli / api
	Mode           string    `json:"mode"`         // quick / chat / transcript
	RawInput       string    `json:"raw_input"`
	Title          *string   `json:"title"`
	Status         string    `json:"status"` // drafting / needs_review / ready / sent / discarded
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

const (
	RequestStatusDrafting    = "drafting"
	RequestStatusNeedsReview = "needs_review"
	RequestStatusReady       = "ready"
	RequestStatusSent        = "sent"
	RequestStatusDiscarded   = "discarded"

	RequestModeQuick      = "quick"
	RequestModeChat       = "chat"
	RequestModeTranscript = "transcript"
)

// A message in the coaching thread of a request.
type RequestMessage struct {
	ID        string    `json:"id"`
	RequestID string    `json:"request_id"`
	Role      string    `json:"role"` // user / booth / system
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"created_at"`
}

// Data Transfer Objects (for sending data to frontend)

// The person who made a request.
type RequestRequester struct {
	ID        string `json:"id"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	AvatarURL string `json:"avatar_url"`
}

// A request with its requester and number of tickets. Fields of Request are inlined.
type RequestDTO struct {
	Request
	Requester   *RequestRequester `json:"requester"` // null if the user was deleted
	TicketCount int               `json:"ticket_count"`
}

// A request with its coaching thread and tickets. Fields of RequestDTO are inlined.
type RequestDetailDTO struct {
	RequestDTO
	Messages []RequestMessage `json:"messages"`
	Tickets  []Ticket         `json:"tickets"`
}
