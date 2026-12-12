package models

import (
	"encoding/json"
	"time"
)

// Database Models

// Something an organisation has taught booth: a term, a person, a routing rule or a source.
type KnowledgeEntry struct {
	ID             string          `json:"id"`
	OrganisationID string          `json:"organisation_id"`
	Kind           string          `json:"kind"` // term / person / rule / source
	Title          string          `json:"title"`
	Body           string          `json:"body"`
	Metadata       json.RawMessage `json:"metadata"`   // kind-specific fields, always a JSON object
	CreatedBy      *string         `json:"created_by"` // user id
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
}

const (
	KnowledgeKindTerm   = "term"
	KnowledgeKindPerson = "person"
	KnowledgeKindRule   = "rule"
	KnowledgeKindSource = "source"
)
