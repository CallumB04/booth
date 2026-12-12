package api

import (
	"net/http"

	"github.com/CallumB04/ticket-system/backend/internal/auth"
	"github.com/CallumB04/ticket-system/backend/internal/db"
)

// Register handlers to REST api routes.
// Every route except the root requires a valid Supabase JWT, and every
// /organisations/{orgID}/... handler first checks the user is a member.
func RegisterHandlers(q db.Querier) *http.ServeMux {
	// Create multiplexer
	mux := http.NewServeMux()

	// --- v1 ---
	v1 := http.NewServeMux()
	v1.Handle("GET /", handleRoot())

	// User Profiles (non-plural route as user can only have one profile)
	v1.Handle("GET /profile", auth.AuthMiddleware(handleFetchUserProfile(q)))
	v1.Handle("PATCH /profile", auth.AuthMiddleware(handleUpdateUserProfile(q)))

	// Organisations
	v1.Handle("GET /organisations", auth.AuthMiddleware(handleFetchOrganisations(q)))
	v1.Handle("POST /organisations", auth.AuthMiddleware(handleCreateOrganisation(q)))
	v1.Handle("PATCH /organisations/{orgID}", auth.AuthMiddleware(handleUpdateOrganisation(q)))

	// Organisation Members
	v1.Handle("GET /organisations/{orgID}/members", auth.AuthMiddleware(handleFetchOrganisationMembers(q)))
	v1.Handle("PATCH /organisations/{orgID}/members/{userID}", auth.AuthMiddleware(handleUpdateMemberRole(q)))
	v1.Handle("DELETE /organisations/{orgID}/members/{userID}", auth.AuthMiddleware(handleRemoveMember(q)))

	// Organisation Invites
	v1.Handle("GET /organisations/{orgID}/invites", auth.AuthMiddleware(handleListInvites(q)))
	v1.Handle("POST /organisations/{orgID}/invites", auth.AuthMiddleware(handleCreateInvite(q)))
	v1.Handle("DELETE /organisations/{orgID}/invites/{inviteID}", auth.AuthMiddleware(handleRevokeInvite(q)))
	v1.Handle("GET /invites/{token}", auth.AuthMiddleware(handlePreviewInvite(q)))
	v1.Handle("POST /invites/accept", auth.AuthMiddleware(handleAcceptInvite(q)))

	// Organisation Settings
	v1.Handle("GET /organisations/{orgID}/settings", auth.AuthMiddleware(handleFetchSettings(q)))
	v1.Handle("PATCH /organisations/{orgID}/settings", auth.AuthMiddleware(handleUpdateSettings(q)))

	// Teams
	v1.Handle("GET /organisations/{orgID}/teams", auth.AuthMiddleware(handleFetchTeams(q)))
	v1.Handle("POST /organisations/{orgID}/teams", auth.AuthMiddleware(handleCreateTeam(q)))
	v1.Handle("PATCH /organisations/{orgID}/teams/{teamID}", auth.AuthMiddleware(handleUpdateTeam(q)))
	v1.Handle("DELETE /organisations/{orgID}/teams/{teamID}", auth.AuthMiddleware(handleDeleteTeam(q)))

	// Team Members
	v1.Handle("GET /organisations/{orgID}/teams/{teamID}/members", auth.AuthMiddleware(handleFetchTeamMembers(q)))
	v1.Handle("POST /organisations/{orgID}/teams/{teamID}/members", auth.AuthMiddleware(handleAddTeamMember(q)))
	v1.Handle("DELETE /organisations/{orgID}/teams/{teamID}/members/{userID}", auth.AuthMiddleware(handleRemoveTeamMember(q)))

	// Requests
	v1.Handle("GET /organisations/{orgID}/requests", auth.AuthMiddleware(handleListRequests(q)))
	v1.Handle("POST /organisations/{orgID}/requests", auth.AuthMiddleware(handleCreateRequest(q)))
	v1.Handle("GET /organisations/{orgID}/requests/{requestID}", auth.AuthMiddleware(handleFetchRequest(q)))
	v1.Handle("PATCH /organisations/{orgID}/requests/{requestID}", auth.AuthMiddleware(handleUpdateRequest(q)))
	v1.Handle("POST /organisations/{orgID}/requests/{requestID}/messages", auth.AuthMiddleware(handleCreateRequestMessage(q)))
	v1.Handle("POST /organisations/{orgID}/requests/{requestID}/draft", auth.AuthMiddleware(handleDraftRequest(q)))
	v1.Handle("POST /organisations/{orgID}/requests/{requestID}/tickets", auth.AuthMiddleware(handleCreateTicket(q)))

	// Tickets
	v1.Handle("GET /organisations/{orgID}/tickets", auth.AuthMiddleware(handleListTickets(q)))
	v1.Handle("GET /organisations/{orgID}/tickets/{ticketID}", auth.AuthMiddleware(handleFetchTicket(q)))
	v1.Handle("GET /organisations/{orgID}/tickets/by-key/{key}", auth.AuthMiddleware(handleFetchTicketByKey(q)))
	v1.Handle("PATCH /organisations/{orgID}/tickets/{ticketID}", auth.AuthMiddleware(handleUpdateTicket(q)))
	v1.Handle("POST /organisations/{orgID}/tickets/{ticketID}/approve", auth.AuthMiddleware(handleApproveTicket(q)))
	v1.Handle("POST /organisations/{orgID}/tickets/{ticketID}/reject", auth.AuthMiddleware(handleRejectTicket(q)))
	v1.Handle("POST /organisations/{orgID}/tickets/{ticketID}/send", auth.AuthMiddleware(handleSendTicket(q)))

	// Knowledge
	v1.Handle("GET /organisations/{orgID}/knowledge", auth.AuthMiddleware(handleListKnowledge(q)))
	v1.Handle("POST /organisations/{orgID}/knowledge", auth.AuthMiddleware(handleCreateKnowledge(q)))
	v1.Handle("PATCH /organisations/{orgID}/knowledge/{entryID}", auth.AuthMiddleware(handleUpdateKnowledge(q)))
	v1.Handle("DELETE /organisations/{orgID}/knowledge/{entryID}", auth.AuthMiddleware(handleDeleteKnowledge(q)))

	// Connections
	v1.Handle("GET /organisations/{orgID}/connections", auth.AuthMiddleware(handleListConnections(q)))
	v1.Handle("POST /organisations/{orgID}/connections", auth.AuthMiddleware(handleCreateConnection(q)))
	v1.Handle("PATCH /organisations/{orgID}/connections/{connectionID}", auth.AuthMiddleware(handleUpdateConnection(q)))
	v1.Handle("DELETE /organisations/{orgID}/connections/{connectionID}", auth.AuthMiddleware(handleDeleteConnection(q)))

	// Notifications
	v1.Handle("GET /notifications", auth.AuthMiddleware(handleFetchNotifications(q)))
	v1.Handle("PATCH /notifications/{notificationID}", auth.AuthMiddleware(handleMarkNotificationRead(q)))
	v1.Handle("DELETE /notifications/{notificationID}", auth.AuthMiddleware(handleArchiveNotification(q)))

	// Mount v1 routes under /v1 prefix
	mux.Handle("/v1/", http.StripPrefix("/v1", v1))

	return mux
}
