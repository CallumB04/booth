package models

import "time"

// Database Models

type Organisation struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	LogoURL   string    `json:"logo_url"`
	CreatedBy string    `json:"created_by"` // organisation owner
	CreatedAt time.Time `json:"created_at"`
}

type OrganisationRole string

const (
	RoleOwner  OrganisationRole = "owner"
	RoleAdmin  OrganisationRole = "admin"
	RoleMember OrganisationRole = "member"
)

type OrganisationMember struct {
	OrganisationID string           `json:"organisation_id"`
	UserID         string           `json:"user_id"`
	Role           OrganisationRole `json:"role"`       // owner / admin / member
	InvitedBy      string           `json:"invited_by"` // user id
	CreatedAt      time.Time        `json:"created_at"`
}

// Per-organisation agent settings (1:1 with organisations, created by db trigger).
type OrganisationSettings struct {
	OrganisationID                 string     `json:"organisation_id"`
	ApprovalThreshold              float64    `json:"approval_threshold"` // 0..1, tickets below this wait for a human
	AutoSend                       bool       `json:"auto_send"`
	Tone                           string     `json:"tone"` // neutral / concise / friendly / formal
	TicketTemplate                 string     `json:"ticket_template"`
	DefaultDestinationConnectionID *string    `json:"default_destination_connection_id"`
	OnboardingDismissedAt          *time.Time `json:"onboarding_dismissed_at"`
	CreatedAt                      time.Time  `json:"created_at"`
	UpdatedAt                      time.Time  `json:"updated_at"`
}

const (
	ToneNeutral  = "neutral"
	ToneConcise  = "concise"
	ToneFriendly = "friendly"
	ToneFormal   = "formal"
)

// Data Transfer Objects (for sending data to frontend)

type OrganisationDTO struct {
	ID               string    `json:"id"`
	Name             string    `json:"name"`
	LogoURL          string    `json:"logo_url"`
	TicketPrefix     string    `json:"ticket_prefix"`      // e.g. ACM, shown in ticket keys (ACM-142)
	NextTicketNumber int       `json:"next_ticket_number"` // the number the next ticket will get
	CreatedBy        string    `json:"created_by"`         // organisation owner
	Role             string    `json:"role"`               // the authenticated user's role in this organisation
	MemberCount      int16     `json:"member_count"`
	CreatedAt        time.Time `json:"created_at"`
}

type OrganisationMemberDTO struct {
	User     UserProfile `json:"user"`
	Email    string      `json:"email"` // from auth.users, "" if unknown
	Role     string      `json:"role"`
	JoinedAt time.Time   `json:"joined_at"` // created_at within db
}
