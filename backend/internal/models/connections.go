package models

import (
	"encoding/json"
	"time"
)

// Database Models

// A link between an organisation and an external tool.
type Connection struct {
	ID             string          `json:"id"`
	OrganisationID string          `json:"organisation_id"`
	Provider       string          `json:"provider"` // slack / teams / jira / linear / github / notion / granola
	Role           string          `json:"role"`     // chat / destination / source
	Status         string          `json:"status"`   // pending / connected / error / disconnected
	Config         json.RawMessage `json:"config"`   // provider-specific settings, always a JSON object
	ErrorMessage   *string         `json:"error_message"`
	ConnectedBy    *string         `json:"connected_by"` // user id
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
}

const (
	ConnectionRoleChat        = "chat"
	ConnectionRoleDestination = "destination"
	ConnectionRoleSource      = "source"

	ConnectionStatusPending      = "pending"
	ConnectionStatusConnected    = "connected"
	ConnectionStatusError        = "error"
	ConnectionStatusDisconnected = "disconnected"
)

// Every supported provider and the role it plays.
var ConnectionProviderRoles = map[string]string{
	"slack":   ConnectionRoleChat,
	"teams":   ConnectionRoleChat,
	"jira":    ConnectionRoleDestination,
	"linear":  ConnectionRoleDestination,
	"github":  ConnectionRoleDestination,
	"notion":  ConnectionRoleSource,
	"granola": ConnectionRoleSource,
}
