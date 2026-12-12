package api

import (
	"encoding/json"
	"net/http"
	"reflect"
	"sort"
	"strings"
	"testing"

	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/jackc/pgx/v5"
)

// More fixed ids from supabase/seed.sql.
const (
	seedNewbie = "00000000-0000-4000-8000-000000000005" // Acme member with an empty profile

	seedTeamBackend = "20000000-0000-4000-8000-000000000001"
	seedTeamOps     = "20000000-0000-4000-8000-000000000004" // Northwind

	seedConnSlack  = "30000000-0000-4000-8000-000000000001" // chat, connected
	seedConnJira   = "30000000-0000-4000-8000-000000000002" // destination, connected, Acme default
	seedConnGithub = "30000000-0000-4000-8000-000000000004" // destination, error

	seedKnowledgeByMaya = "40000000-0000-4000-8000-000000000002"

	seedRequestDrafting  = "50000000-0000-4000-8000-000000000001" // R1, by callum, no tickets
	seedRequestSent      = "50000000-0000-4000-8000-000000000004" // R4
	seedRequestDiscarded = "50000000-0000-4000-8000-000000000005" // R5, by newbie

	seedTicketRejected = "60000000-0000-4000-8000-000000000007" // T7

	seedInvitePriyaToken = "seedtokenpriya0000000000000000000000000000000004"
	seedInviteExpired    = "seedtokenexpired000000000000000000000000000000002"
)

// Every route pattern must be accepted by the mux (conflicting patterns panic at registration).
func TestRegisterHandlers_PatternsAreValid(t *testing.T) {
	t.Setenv("SUPABASE_URL", "http://127.0.0.1:54321")
	RegisterHandlers(nil)
}

// Shorthand for running a handler against the test transaction.
type smoke struct {
	t  *testing.T
	tx pgx.Tx
}

func (s smoke) do(h func() http.HandlerFunc, method, user string, body any, path map[string]string, want int) []byte {
	s.t.Helper()
	w := serve(h(), newTestRequest(s.t, method, user, body, path))
	wantStatus(s.t, w, want)
	return w.Body.Bytes()
}

// Whether two JSON documents are equal, ignoring whitespace and key order.
func sameJSON(got json.RawMessage, want string) bool {
	var a, b any
	if json.Unmarshal(got, &a) != nil || json.Unmarshal([]byte(want), &b) != nil {
		return false
	}
	return reflect.DeepEqual(a, b)
}

func acme(extra ...string) map[string]string {
	path := map[string]string{"orgID": seedAcme}
	for i := 0; i+1 < len(extra); i += 2 {
		path[extra[i]] = extra[i+1]
	}
	return path
}

func TestSmoke_ExistingEndpoints(t *testing.T) {
	tx := testTx(t)
	s := smoke{t, tx}

	// Organisations include the caller's role.
	var orgs []models.OrganisationDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchOrganisations(tx) }, "GET", seedCallum, nil, nil, 200), &orgs)
	roles := map[string]string{}
	for _, o := range orgs {
		roles[o.ID] = o.Role
	}
	if len(orgs) != 2 || roles[seedAcme] != "owner" || roles[seedNorthwind] != "member" {
		t.Errorf("callum's organisations = %+v, want Acme as owner and Northwind as member", orgs)
	}

	// Team members used to always fail (7 scan targets for 6 columns).
	var members []models.TeamMemberDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchTeamMembers(tx) }, "GET", seedCallum, nil, acme("teamID", seedTeamBackend), 200), &members)
	if len(members) != 2 {
		t.Errorf("backend team members = %d, want 2", len(members))
	}
	// A team from another organisation is not found.
	s.do(func() http.HandlerFunc { return handleFetchTeamMembers(tx) }, "GET", seedCallum, nil, acme("teamID", seedTeamOps), 404)

	// newbie has NULL avatar_url and country, and an empty first name.
	var profile models.UserProfile
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchUserProfile(tx) }, "GET", seedNewbie, nil, nil, 200), &profile)
	if profile.FirstName != "" || profile.AvatarURL != "" || profile.Country != "" {
		t.Errorf("newbie profile = %+v, want empty strings", profile)
	}
	s.do(func() http.HandlerFunc { return handleUpdateUserProfile(tx) }, "PATCH", seedNewbie, map[string]any{"first_name": "Sam"}, nil, 200)

	// Members come with their email address (from auth.users).
	var orgMembers []models.OrganisationMemberDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchOrganisationMembers(tx) }, "GET", seedDev, nil, acme(), 200), &orgMembers)
	emails := map[string]string{}
	for _, m := range orgMembers {
		emails[m.User.ID] = m.Email
	}
	if emails[seedCallum] != "callum@booth.test" || emails[seedMaya] != "maya@booth.test" {
		t.Errorf("member emails = callum %q, maya %q", emails[seedCallum], emails[seedMaya])
	}
	s.do(func() http.HandlerFunc { return handleFetchOrganisationMembers(tx) }, "GET", seedPriya, nil, acme(), 404)
	s.do(func() http.HandlerFunc { return handleFetchTeams(tx) }, "GET", seedDev, nil, acme(), 200)

	// Empty lists are [] rather than null.
	var created models.OrganisationDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleCreateOrganisation(tx) }, "POST", seedDev, map[string]any{"name": "Fresh Org"}, nil, 201), &created)
	if created.Role != "owner" || created.MemberCount != 1 || created.LogoURL != "" {
		t.Errorf("created organisation = %+v, want owner role, 1 member, empty logo", created)
	}
	fresh := map[string]string{"orgID": created.ID}
	for name, h := range map[string]http.HandlerFunc{
		"teams": handleFetchTeams(tx), "requests": handleListRequests(tx), "tickets": handleListTickets(tx),
		"knowledge": handleListKnowledge(tx), "connections": handleListConnections(tx), "invites": handleListInvites(tx),
	} {
		w := serve(h, newTestRequest(t, "GET", seedDev, nil, fresh))
		wantStatus(t, w, 200)
		if got := w.Body.String(); got != "[]\n" {
			t.Errorf("empty %s list = %q, want []", name, got)
		}
	}
	// The settings row was created by the trigger, with defaults.
	var settings models.OrganisationSettings
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchSettings(tx) }, "GET", seedDev, nil, fresh, 200), &settings)
	if settings.ApprovalThreshold != 0.75 || settings.Tone != "neutral" || settings.DefaultDestinationConnectionID != nil {
		t.Errorf("default settings = %+v", settings)
	}

	var notifications []models.Notification
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchNotifications(tx) }, "GET", seedCallum, nil, nil, 200), &notifications)
	if len(notifications) != 22 {
		t.Errorf("callum's notifications = %d, want 22 (welcome, 17 org-invite, 4 about requests and tickets)", len(notifications))
	}
}

func TestSmoke_OrganisationMembersInvitesSettings(t *testing.T) {
	tx := testTx(t)
	s := smoke{t, tx}

	// Organisation: members can't rename, admins can.
	s.do(func() http.HandlerFunc { return handleUpdateOrganisation(tx) }, "PATCH", seedDev, map[string]any{"name": "x"}, acme(), 403)
	s.do(func() http.HandlerFunc { return handleUpdateOrganisation(tx) }, "PATCH", seedMaya, map[string]any{"name": " "}, acme(), 422)
	var org models.OrganisationDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateOrganisation(tx) }, "PATCH", seedMaya, map[string]any{"name": "Acme Robotics Ltd", "logo_url": "https://acme.test/logo.png"}, acme(), 200), &org)
	if org.Name != "Acme Robotics Ltd" || org.Role != "admin" || org.LogoURL == "" {
		t.Errorf("updated organisation = %+v", org)
	}

	// Roles: only owners change roles; the last owner can't be demoted or removed.
	s.do(func() http.HandlerFunc { return handleUpdateMemberRole(tx) }, "PATCH", seedMaya, map[string]any{"role": "admin"}, acme("userID", seedDev), 403)
	s.do(func() http.HandlerFunc { return handleUpdateMemberRole(tx) }, "PATCH", seedCallum, map[string]any{"role": "king"}, acme("userID", seedDev), 422)
	s.do(func() http.HandlerFunc { return handleUpdateMemberRole(tx) }, "PATCH", seedCallum, map[string]any{"role": "member"}, acme("userID", seedCallum), 409)
	s.do(func() http.HandlerFunc { return handleRemoveMember(tx) }, "DELETE", seedCallum, nil, acme("userID", seedCallum), 409)
	s.do(func() http.HandlerFunc { return handleUpdateMemberRole(tx) }, "PATCH", seedCallum, map[string]any{"role": "admin"}, acme("userID", seedDev), 200)
	s.do(func() http.HandlerFunc { return handleUpdateMemberRole(tx) }, "PATCH", seedCallum, map[string]any{"role": "admin"}, acme("userID", seedPriya), 404)

	// Removal: admins can't remove owners; members can leave; non-admins can't remove others.
	s.do(func() http.HandlerFunc { return handleRemoveMember(tx) }, "DELETE", seedMaya, nil, acme("userID", seedCallum), 403)
	s.do(func() http.HandlerFunc { return handleRemoveMember(tx) }, "DELETE", seedNewbie, nil, acme("userID", seedMaya), 403)
	s.do(func() http.HandlerFunc { return handleRemoveMember(tx) }, "DELETE", seedNewbie, nil, acme("userID", seedNewbie), 204)
	s.do(func() http.HandlerFunc { return handleFetchTeams(tx) }, "GET", seedNewbie, nil, acme(), 404)

	// Invites.
	s.do(func() http.HandlerFunc { return handleListInvites(tx) }, "GET", seedNewbie, nil, acme(), 404)
	var invites []models.OrganisationInvite
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleListInvites(tx) }, "GET", seedMaya, nil, acme(), 200), &invites)
	if len(invites) != 7 {
		t.Errorf("unaccepted Acme invites = %d, want 7 (4 pending, 3 expired)", len(invites))
	}
	s.do(func() http.HandlerFunc { return handleCreateInvite(tx) }, "POST", seedMaya, map[string]any{"email": "not an email"}, acme(), 422)
	s.do(func() http.HandlerFunc { return handleCreateInvite(tx) }, "POST", seedMaya, map[string]any{"email": "SAM@booth.test"}, acme(), 409)  // pending exists
	s.do(func() http.HandlerFunc { return handleCreateInvite(tx) }, "POST", seedMaya, map[string]any{"email": "maya@booth.test"}, acme(), 409) // already a member
	var invite models.OrganisationInvite
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleCreateInvite(tx) }, "POST", seedMaya, map[string]any{"email": "jo@booth.test", "role": "admin"}, acme(), 201), &invite) // replaces the expired one
	if len(invite.Token) != 48 || invite.Role != "admin" || invite.AcceptedAt != nil {
		t.Errorf("created invite = %+v", invite)
	}
	// The failed inserts above must not have poisoned the transaction.
	s.do(func() http.HandlerFunc { return handleRevokeInvite(tx) }, "DELETE", seedMaya, nil, acme("inviteID", invite.ID), 204)
	s.do(func() http.HandlerFunc { return handleRevokeInvite(tx) }, "DELETE", seedMaya, nil, acme("inviteID", invite.ID), 404)

	// Accepting.
	s.do(func() http.HandlerFunc { return handleAcceptInvite(tx) }, "POST", seedPriya, map[string]any{"token": "nope"}, nil, 404)
	var joined models.OrganisationDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleAcceptInvite(tx) }, "POST", seedPriya, map[string]any{"token": seedInvitePriyaToken}, nil, 200), &joined)
	if joined.ID != seedAcme || joined.Role != "member" {
		t.Errorf("joined organisation = %+v, want Acme as member", joined)
	}
	s.do(func() http.HandlerFunc { return handleAcceptInvite(tx) }, "POST", seedPriya, map[string]any{"token": seedInvitePriyaToken}, nil, 409)
	s.do(func() http.HandlerFunc { return handleFetchTeams(tx) }, "GET", seedPriya, nil, acme(), 200)

	// Settings.
	s.do(func() http.HandlerFunc { return handleUpdateSettings(tx) }, "PATCH", seedPriya, map[string]any{"auto_send": true}, acme(), 403)
	s.do(func() http.HandlerFunc { return handleUpdateSettings(tx) }, "PATCH", seedMaya, map[string]any{"approval_threshold": 1.5, "tone": "shouty"}, acme(), 422)
	s.do(func() http.HandlerFunc { return handleUpdateSettings(tx) }, "PATCH", seedMaya, map[string]any{"default_destination_connection_id": seedConnSlack}, acme(), 422) // chat, not a destination
	var settings models.OrganisationSettings
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateSettings(tx) }, "PATCH", seedMaya,
		map[string]any{"approval_threshold": 0.9, "auto_send": true, "tone": "formal", "default_destination_connection_id": nil, "onboarding_dismissed": true}, acme(), 200), &settings)
	if settings.ApprovalThreshold != 0.9 || !settings.AutoSend || settings.Tone != "formal" ||
		settings.DefaultDestinationConnectionID != nil || settings.OnboardingDismissedAt == nil {
		t.Errorf("updated settings = %+v", settings)
	}
}

func TestSmoke_Teams(t *testing.T) {
	tx := testTx(t)
	s := smoke{t, tx}

	s.do(func() http.HandlerFunc { return handleCreateTeam(tx) }, "POST", seedDev, map[string]any{"name": "QA"}, acme(), 403)
	s.do(func() http.HandlerFunc { return handleCreateTeam(tx) }, "POST", seedMaya, map[string]any{"name": "QA", "color": "beige"}, acme(), 422)
	var team models.TeamDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleCreateTeam(tx) }, "POST", seedMaya, map[string]any{"name": "QA", "color": "amber"}, acme(), 201), &team)
	if team.Name != "QA" || team.Description != "" || team.MemberCount != 0 {
		t.Errorf("created team = %+v", team)
	}
	path := acme("teamID", team.ID)

	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateTeam(tx) }, "PATCH", seedMaya, map[string]any{"description": "Testing", "color": "sky"}, path, 200), &team)
	if team.Description != "Testing" || team.Color != "sky" {
		t.Errorf("updated team = %+v", team)
	}

	s.do(func() http.HandlerFunc { return handleAddTeamMember(tx) }, "POST", seedMaya, map[string]any{"user_id": seedPriya}, path, 422) // not in Acme
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleAddTeamMember(tx) }, "POST", seedMaya, map[string]any{"user_id": seedDev}, path, 201), &team)
	s.do(func() http.HandlerFunc { return handleAddTeamMember(tx) }, "POST", seedMaya, map[string]any{"user_id": seedDev}, path, 201) // idempotent
	if team.MemberCount != 1 {
		t.Errorf("member count = %d, want 1", team.MemberCount)
	}
	s.do(func() http.HandlerFunc { return handleRemoveTeamMember(tx) }, "DELETE", seedMaya, nil, acme("teamID", team.ID, "userID", seedDev), 204)
	s.do(func() http.HandlerFunc { return handleRemoveTeamMember(tx) }, "DELETE", seedMaya, nil, acme("teamID", team.ID, "userID", seedDev), 404)

	s.do(func() http.HandlerFunc { return handleDeleteTeam(tx) }, "DELETE", seedMaya, nil, acme("teamID", seedTeamOps), 404) // Northwind's team
	s.do(func() http.HandlerFunc { return handleDeleteTeam(tx) }, "DELETE", seedMaya, nil, path, 204)
}

func TestSmoke_RequestsAndTickets(t *testing.T) {
	tx := testTx(t)
	s := smoke{t, tx}

	// Lists and filters.
	list := func(user, query string, want int) []models.RequestDTO {
		t.Helper()
		r := newTestRequest(t, "GET", user, nil, acme())
		r.URL.RawQuery = query
		w := serve(handleListRequests(tx), r)
		wantStatus(t, w, want)
		var out []models.RequestDTO
		json.Unmarshal(w.Body.Bytes(), &out)
		return out
	}
	if got := list(seedCallum, "", 200); len(got) != 70 {
		t.Errorf("Acme requests = %d, want 70", len(got))
	}
	if got := list(seedCallum, "mine=1", 200); len(got) != 5 {
		t.Errorf("callum's Acme requests = %d, want 5", len(got))
	}
	review := list(seedCallum, "status=needs_review,sent", 200)
	if len(review) != 55 {
		t.Fatalf("needs_review+sent requests = %d, want 55 (13 needs_review, 42 sent)", len(review))
	}
	for _, r := range review {
		// newbie (empty profile) has one request waiting for review; everyone else has a name.
		if r.TicketCount < 1 || r.Requester == nil || (r.Requester.FirstName == "" && r.Requester.ID != seedNewbie) {
			t.Errorf("request %s = ticket_count %d, requester %+v; want at least 1 ticket and a named requester", r.ID, r.TicketCount, r.Requester)
		}
	}
	list(seedCallum, "status=bogus", 422)

	listTickets := func(query string, want int) []models.Ticket {
		t.Helper()
		r := newTestRequest(t, "GET", seedDev, nil, acme())
		r.URL.RawQuery = query
		w := serve(handleListTickets(tx), r)
		wantStatus(t, w, want)
		var out []models.Ticket
		json.Unmarshal(w.Body.Bytes(), &out)
		return out
	}
	if got := listTickets("", 200); len(got) != 148 {
		t.Errorf("Acme tickets = %d, want 148", len(got))
	}
	if got := listTickets("status=needs_review", 200); len(got) != 21 {
		t.Errorf("needs_review tickets = %d, want 21", len(got))
	}
	if got := listTickets("assignee=me&status=sent,approved", 200); len(got) != 32 {
		t.Errorf("dev's sent+approved tickets = %d, want 32", len(got))
	}
	if got := listTickets("request_id="+seedRequestMixed, 200); len(got) != 2 {
		t.Errorf("tickets on R3 = %d, want 2", len(got))
	}
	listTickets("assignee=somebody", 422)

	// Detail: seeded ticket with its event trail.
	var detail models.TicketDetailDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchTicket(tx) }, "GET", seedDev, nil, acme("ticketID", "60000000-0000-4000-8000-000000000005"), 200), &detail)
	if len(detail.Events) != 4 || detail.Events[0].Kind != "created" || detail.Events[0].ActorID != nil || detail.Events[3].Kind != "sent" {
		t.Errorf("T5 events = %+v, want created (by booth) ... sent", detail.Events)
	}
	if detail.Confidence == nil || *detail.Confidence != 0.91 || len(detail.AcceptanceCriteria) != 3 {
		t.Errorf("T5 = confidence %v, %d criteria", detail.Confidence, len(detail.AcceptanceCriteria))
	}
	s.do(func() http.HandlerFunc { return handleFetchTicket(tx) }, "GET", seedCallum, nil,
		map[string]string{"orgID": seedNorthwind, "ticketID": "60000000-0000-4000-8000-000000000005"}, 404)

	// Draft is an honest no-op.
	body := s.do(func() http.HandlerFunc { return handleDraftRequest(tx) }, "POST", seedDev, nil, acme("requestID", seedRequestDrafting), 202)
	if string(body) != "{\"status\":\"queued\"}\n" {
		t.Errorf("draft response = %s", body)
	}
	s.do(func() http.HandlerFunc { return handleDraftRequest(tx) }, "POST", seedDev, nil, acme("requestID", seedRequestSent), 409)
	s.do(func() http.HandlerFunc { return handleDraftRequest(tx) }, "POST", seedDev, nil, acme("requestID", seedRequestDiscarded), 409)

	// Messages.
	var msg models.RequestMessage
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleCreateRequestMessage(tx) }, "POST", seedDev, map[string]any{"content": "any update?"}, acme("requestID", seedRequestDrafting), 201), &msg)
	if msg.Role != "user" || msg.Content != "any update?" {
		t.Errorf("message = %+v", msg)
	}
	s.do(func() http.HandlerFunc { return handleCreateRequestMessage(tx) }, "POST", seedDev, map[string]any{"content": ""}, acme("requestID", seedRequestDrafting), 422)
	s.do(func() http.HandlerFunc { return handleCreateRequestMessage(tx) }, "POST", seedDev, map[string]any{"content": "hi"}, acme("requestID", seedRequestDiscarded), 409)

	// Manual ticket: defaults to a draft with the organisation's default destination and no confidence.
	s.do(func() http.HandlerFunc { return handleCreateTicket(tx) }, "POST", seedDev, map[string]any{"title": ""}, acme("requestID", seedRequestDrafting), 422)
	s.do(func() http.HandlerFunc { return handleCreateTicket(tx) }, "POST", seedDev, map[string]any{"title": "x", "assignee_id": seedPriya, "team_id": seedTeamOps}, acme("requestID", seedRequestDrafting), 422)
	s.do(func() http.HandlerFunc { return handleCreateTicket(tx) }, "POST", seedDev, map[string]any{"title": "x"}, acme("requestID", seedRequestSent), 409)
	var ticket models.Ticket
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleCreateTicket(tx) }, "POST", seedDev,
		map[string]any{"title": "pause a robot from the mobile app", "type": "feature", "acceptance_criteria": []string{" a pause button exists ", ""}},
		acme("requestID", seedRequestDrafting), 201), &ticket)
	if ticket.Status != "draft" || ticket.Confidence != nil || ticket.Priority != "medium" ||
		ticket.DestinationConnectionID == nil || *ticket.DestinationConnectionID != seedConnJira ||
		len(ticket.AcceptanceCriteria) != 1 || ticket.AcceptanceCriteria[0] != "a pause button exists" {
		t.Errorf("manual ticket = %+v", ticket)
	}
	path := acme("ticketID", ticket.ID)

	// Edit, reassign, clear a field with null.
	s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedDev, map[string]any{"priority": "urgent"}, path, 422)
	s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedDev, map[string]any{"destination_connection_id": seedConnSlack}, path, 422)
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedDev,
		map[string]any{"priority": "high", "assignee_id": seedMaya, "team_id": seedTeamBackend, "acceptance_criteria": []string{}}, path, 200), &ticket)
	if ticket.Priority != "high" || ticket.AssigneeID == nil || *ticket.AssigneeID != seedMaya || ticket.AcceptanceCriteria == nil || len(ticket.AcceptanceCriteria) != 0 {
		t.Errorf("edited ticket = %+v", ticket)
	}
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedDev, map[string]any{"assignee_id": nil}, path, 200), &ticket)
	if ticket.AssigneeID != nil {
		t.Errorf("assignee_id = %v, want null after clearing", *ticket.AssigneeID)
	}

	// Review flow: reject with a reason, restore, approve, un-approve, approve, send.
	s.do(func() http.HandlerFunc { return handleRejectTicket(tx) }, "POST", seedDev, map[string]any{"reason": "no"}, path, 403)
	s.do(func() http.HandlerFunc { return handleRejectTicket(tx) }, "POST", seedMaya, map[string]any{"reason": "not now"}, path, 200)
	s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedDev, map[string]any{"title": "nope"}, path, 409)    // rejected tickets aren't editable
	s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedDev, map[string]any{"status": "draft"}, path, 403)  // restoring is a review decision
	s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedMaya, map[string]any{"status": "sent"}, path, 422)  // only draft or needs_review
	s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedMaya, map[string]any{"status": "draft"}, path, 200) // restore
	s.do(func() http.HandlerFunc { return handleRejectTicket(tx) }, "POST", seedMaya, nil, acme("ticketID", seedTicketRejected), 409)
	s.do(func() http.HandlerFunc { return handleApproveTicket(tx) }, "POST", seedMaya, nil, path, 200)
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateTicket(tx) }, "PATCH", seedMaya, map[string]any{"status": "draft"}, path, 200), &ticket) // un-approve
	if ticket.Status != "draft" || ticket.ApprovedBy != nil {
		t.Errorf("un-approved ticket = status %q, approved_by %v", ticket.Status, ticket.ApprovedBy)
	}
	s.do(func() http.HandlerFunc { return handleSendTicket(tx) }, "POST", seedMaya, nil, path, 409)
	s.do(func() http.HandlerFunc { return handleApproveTicket(tx) }, "POST", seedMaya, nil, path, 200)
	s.do(func() http.HandlerFunc { return handleSendTicket(tx) }, "POST", seedDev, nil, path, 403)
	s.do(func() http.HandlerFunc { return handleSendTicket(tx) }, "POST", seedMaya, nil, path, 200)

	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchTicket(tx) }, "GET", seedDev, nil, path, 200), &detail)
	// Every step left an event. (All events share one timestamp here because the test runs
	// in a single transaction, so compare them without relying on their order.)
	kinds := []string{}
	for _, e := range detail.Events {
		kinds = append(kinds, e.Kind)
	}
	sort.Strings(kinds)
	if got := strings.Join(kinds, " "); got != "approved approved created edited edited reassigned reassigned rejected sent" {
		t.Errorf("event kinds = %s", got)
	}

	// Its only ticket is sent, so the request is sent; and a sent request can't be discarded.
	var req models.RequestDetailDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchRequest(tx) }, "GET", seedDev, nil, acme("requestID", seedRequestDrafting), 200), &req)
	if req.Status != "sent" || req.TicketCount != 1 || len(req.Tickets) != 1 || len(req.Messages) != 1 {
		t.Errorf("request = status %q, ticket_count %d, %d tickets, %d messages", req.Status, req.TicketCount, len(req.Tickets), len(req.Messages))
	}
	s.do(func() http.HandlerFunc { return handleUpdateRequest(tx) }, "PATCH", seedCallum, map[string]any{"status": "discarded"}, acme("requestID", seedRequestDrafting), 409)

	// Request edits: requester or admin only; only "discarded" can be set.
	r3 := acme("requestID", seedRequestMixed) // requested by maya
	s.do(func() http.HandlerFunc { return handleUpdateRequest(tx) }, "PATCH", seedDev, map[string]any{"title": "mine now"}, r3, 403)
	s.do(func() http.HandlerFunc { return handleUpdateRequest(tx) }, "PATCH", seedMaya, map[string]any{"status": "sent"}, r3, 422)
	var updated models.RequestDTO
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateRequest(tx) }, "PATCH", seedMaya, map[string]any{"title": nil, "status": "discarded"}, r3, 200), &updated)
	if updated.Title != nil || updated.Status != "discarded" {
		t.Errorf("updated request = title %v, status %q", updated.Title, updated.Status)
	}
}

func TestSmoke_KnowledgeAndConnections(t *testing.T) {
	tx := testTx(t)
	s := smoke{t, tx}

	listKnowledge := func(query string, want int) []models.KnowledgeEntry {
		t.Helper()
		r := newTestRequest(t, "GET", seedDev, nil, acme())
		r.URL.RawQuery = query
		w := serve(handleListKnowledge(tx), r)
		wantStatus(t, w, want)
		var out []models.KnowledgeEntry
		json.Unmarshal(w.Body.Bytes(), &out)
		return out
	}
	if got := listKnowledge("", 200); len(got) != 48 {
		t.Errorf("Acme knowledge = %d, want 48", len(got))
	}
	for _, kind := range []string{"term", "person", "rule", "source"} {
		if got := listKnowledge("kind="+kind, 200); len(got) != 12 {
			t.Errorf("Acme %s entries = %d, want 12", kind, len(got))
		}
	}
	if got := listKnowledge("q=billing", 200); len(got) != 2 {
		t.Errorf("knowledge matching billing = %d, want 2 (Devon, the billing rule)", len(got))
	}
	if got := listKnowledge("q=port&kind=term", 200); len(got) != 1 {
		t.Errorf("terms matching the prefix 'port' = %d, want 1 (the portal)", len(got))
	}
	listKnowledge("kind=rumour", 422)

	s.do(func() http.HandlerFunc { return handleCreateKnowledge(tx) }, "POST", seedDev, map[string]any{"kind": "term", "title": "x", "metadata": []int{1}}, acme(), 422)
	var entry models.KnowledgeEntry
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleCreateKnowledge(tx) }, "POST", seedDev,
		map[string]any{"kind": "term", "title": "fleet", "body": "all deployed robots", "metadata": map[string]any{"aliases": []string{"the fleet"}}}, acme(), 201), &entry)
	if entry.CreatedBy == nil || *entry.CreatedBy != seedDev || !sameJSON(entry.Metadata, `{"aliases":["the fleet"]}`) {
		t.Errorf("created entry = %+v (metadata %s)", entry, entry.Metadata)
	}
	path := acme("entryID", entry.ID)
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateKnowledge(tx) }, "PATCH", seedDev, map[string]any{"body": "every robot in the field", "metadata": map[string]any{}}, path, 200), &entry)
	if entry.Body != "every robot in the field" || !sameJSON(entry.Metadata, `{}`) {
		t.Errorf("updated entry = %+v (metadata %s)", entry, entry.Metadata)
	}
	// Members can only change their own entries; admins can change any.
	s.do(func() http.HandlerFunc { return handleUpdateKnowledge(tx) }, "PATCH", seedDev, map[string]any{"title": "x"}, acme("entryID", seedKnowledgeByMaya), 403)
	s.do(func() http.HandlerFunc { return handleDeleteKnowledge(tx) }, "DELETE", seedDev, nil, acme("entryID", seedKnowledgeByMaya), 403)
	s.do(func() http.HandlerFunc { return handleDeleteKnowledge(tx) }, "DELETE", seedMaya, nil, path, 204)
	s.do(func() http.HandlerFunc { return handleDeleteKnowledge(tx) }, "DELETE", seedMaya, nil, path, 404)

	// Connections.
	var connections []models.Connection
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleListConnections(tx) }, "GET", seedDev, nil, acme(), 200), &connections)
	byProvider := map[string]models.Connection{}
	for _, c := range connections {
		byProvider[c.Provider] = c
	}
	if len(connections) != 5 || byProvider["github"].Status != "error" || byProvider["github"].ErrorMessage == nil ||
		*byProvider["github"].ErrorMessage != "token expired" || byProvider["jira"].ErrorMessage != nil {
		t.Errorf("Acme connections = %+v", connections)
	}

	s.do(func() http.HandlerFunc { return handleCreateConnection(tx) }, "POST", seedDev, map[string]any{"provider": "granola"}, acme(), 403)
	s.do(func() http.HandlerFunc { return handleCreateConnection(tx) }, "POST", seedMaya, map[string]any{"provider": "trello"}, acme(), 422)
	s.do(func() http.HandlerFunc { return handleCreateConnection(tx) }, "POST", seedMaya, map[string]any{"provider": "granola", "role": "destination"}, acme(), 422)
	s.do(func() http.HandlerFunc { return handleCreateConnection(tx) }, "POST", seedMaya, map[string]any{"provider": "jira"}, acme(), 409)
	var conn models.Connection
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleCreateConnection(tx) }, "POST", seedMaya, map[string]any{"provider": "granola"}, acme(), 201), &conn) // the 409 above must not poison the tx
	if conn.Status != "pending" || conn.Role != "source" || !sameJSON(conn.Config, `{}`) {
		t.Errorf("created connection = %+v (config %s)", conn, conn.Config)
	}

	gh := acme("connectionID", seedConnGithub)
	s.do(func() http.HandlerFunc { return handleUpdateConnection(tx) }, "PATCH", seedMaya, map[string]any{"status": "error"}, gh, 422)
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleUpdateConnection(tx) }, "PATCH", seedMaya,
		map[string]any{"status": "pending", "config": map[string]any{"repo": "acme-robotics/fleet", "access_token": "should never come back"}}, gh, 200), &conn)
	if conn.Status != "pending" || conn.ErrorMessage != nil || !sameJSON(conn.Config, `{"repo":"acme-robotics/fleet"}`) {
		t.Errorf("retried connection = %+v (config %s)", conn, conn.Config)
	}

	// Soft delete keeps the row but stops it being the organisation's default destination; purge removes it.
	jira := acme("connectionID", seedConnJira)
	s.do(func() http.HandlerFunc { return handleDeleteConnection(tx) }, "DELETE", seedMaya, nil, gh, 204) // not the default: the default stays
	var settings models.OrganisationSettings
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchSettings(tx) }, "GET", seedDev, nil, acme(), 200), &settings)
	if settings.DefaultDestinationConnectionID == nil || *settings.DefaultDestinationConnectionID != seedConnJira {
		t.Errorf("default destination after disconnecting github = %v, want jira kept", settings.DefaultDestinationConnectionID)
	}
	s.do(func() http.HandlerFunc { return handleDeleteConnection(tx) }, "DELETE", seedMaya, nil, jira, 204)
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchSettings(tx) }, "GET", seedDev, nil, acme(), 200), &settings)
	if settings.DefaultDestinationConnectionID != nil {
		t.Errorf("default destination after soft delete = %v, want null", *settings.DefaultDestinationConnectionID)
	}
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleListConnections(tx) }, "GET", seedDev, nil, acme(), 200), &connections)
	for _, c := range connections {
		if c.ID == seedConnJira && c.Status != "disconnected" {
			t.Errorf("jira after soft delete = status %q, want disconnected (row kept)", c.Status)
		}
	}
	r := newTestRequest(t, "DELETE", seedMaya, nil, jira)
	r.URL.RawQuery = "purge=1"
	wantStatus(t, serve(handleDeleteConnection(tx), r), 204)
	json.Unmarshal(s.do(func() http.HandlerFunc { return handleFetchSettings(tx) }, "GET", seedDev, nil, acme(), 200), &settings)
	if settings.DefaultDestinationConnectionID != nil {
		t.Errorf("default destination after purge = %v, want null", *settings.DefaultDestinationConnectionID)
	}
	s.do(func() http.HandlerFunc { return handleDeleteConnection(tx) }, "DELETE", seedMaya, nil, jira, 404)
}
