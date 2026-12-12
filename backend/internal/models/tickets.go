package models

import (
	"encoding/json"
	"time"
)

// Database Models

// A technical, spec'd ticket drafted from a request.
type Ticket struct {
	ID                      string     `json:"id"`
	OrganisationID          string     `json:"organisation_id"`
	Number                  int        `json:"number"` // sequential within the organisation, never reused
	Key                     string     `json:"key"`    // booth's own key, prefix-number, e.g. ACM-142
	RequestID               string     `json:"request_id"`
	Title                   string     `json:"title"`
	Type                    string     `json:"type"`     // bug / feature / task / question
	Priority                string     `json:"priority"` // low / medium / high
	Problem                 string     `json:"problem"`
	AcceptanceCriteria      []string   `json:"acceptance_criteria"`
	Context                 string     `json:"context"`
	Notes                   string     `json:"notes"`
	AssigneeID              *string    `json:"assignee_id"`               // user id
	TeamID                  *string    `json:"team_id"`                   // team id
	DestinationConnectionID *string    `json:"destination_connection_id"` // connection id
	Confidence              *float64   `json:"confidence"`                // 0..1, null for tickets added by hand
	Rationale               string     `json:"rationale"`
	Status                  string     `json:"status"`       // draft / needs_review / approved / sent / rejected
	ExternalKey             *string    `json:"external_key"` // the destination's key, e.g. Jira's ACME-375; not booth's own key
	ExternalURL             *string    `json:"external_url"`
	ApprovedBy              *string    `json:"approved_by"` // user id
	SentBy                  *string    `json:"sent_by"`     // user id
	SentAt                  *time.Time `json:"sent_at"`
	CreatedAt               time.Time  `json:"created_at"`
	UpdatedAt               time.Time  `json:"updated_at"`
}

const (
	TicketStatusDraft       = "draft"
	TicketStatusNeedsReview = "needs_review"
	TicketStatusApproved    = "approved"
	TicketStatusSent        = "sent"
	TicketStatusRejected    = "rejected"

	TicketEventCreated    = "created"
	TicketEventEdited     = "edited"
	TicketEventApproved   = "approved"
	TicketEventRejected   = "rejected"
	TicketEventReassigned = "reassigned"
	TicketEventSent       = "sent"
)

// An entry in the audit trail of a ticket.
type TicketEvent struct {
	ID        string          `json:"id"`
	TicketID  string          `json:"ticket_id"`
	ActorID   *string         `json:"actor_id"` // user id, null = booth
	Kind      string          `json:"kind"`     // created / edited / approved / rejected / reassigned / sent
	Payload   json.RawMessage `json:"payload"`
	CreatedAt time.Time       `json:"created_at"`
}

// Data Transfer Objects (for sending data to frontend)

// A ticket with its audit trail. Fields of Ticket are inlined.
type TicketDetailDTO struct {
	Ticket
	Events []TicketEvent `json:"events"`
}
