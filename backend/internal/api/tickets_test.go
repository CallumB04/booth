package api

import (
	"context"
	"net/http"
	"testing"

	"github.com/CallumB04/ticket-system/backend/internal/models"
	"github.com/jackc/pgx/v5"
)

func TestApproveTicket_MemberForbidden_AdminAllowed(t *testing.T) {
	tx := testTx(t)
	path := map[string]string{"orgID": seedAcme, "ticketID": seedTicketNeedsReview}

	// dev is a plain member: approving is not allowed.
	w := serve(handleApproveTicket(tx), newTestRequest(t, http.MethodPost, seedDev, nil, path))
	wantStatus(t, w, http.StatusForbidden)

	// maya is an admin.
	w = serve(handleApproveTicket(tx), newTestRequest(t, http.MethodPost, seedMaya, nil, path))
	wantStatus(t, w, http.StatusOK)

	var ticket models.Ticket
	decodeBody(t, w, &ticket)
	if ticket.Status != models.TicketStatusApproved {
		t.Errorf("status = %q, want approved", ticket.Status)
	}
	if ticket.ApprovedBy == nil || *ticket.ApprovedBy != seedMaya {
		t.Errorf("approved_by = %v, want maya", ticket.ApprovedBy)
	}

	// The approval is in the audit trail, attributed to maya.
	var events int
	if err := tx.QueryRow(context.Background(), `
		SELECT count(*) FROM public.ticket_events
		WHERE ticket_id = $1 AND kind = 'approved' AND actor_id = $2
	`, seedTicketNeedsReview, seedMaya).Scan(&events); err != nil {
		t.Fatalf("reading events: %v", err)
	}
	if events != 1 {
		t.Errorf("approved events = %d, want 1", events)
	}

	// Approving twice is a conflict.
	w = serve(handleApproveTicket(tx), newTestRequest(t, http.MethodPost, seedMaya, nil, path))
	wantStatus(t, w, http.StatusConflict)
}

func TestSendTicket_RequiresApproved(t *testing.T) {
	tx := testTx(t)

	// A draft can't be sent.
	w := serve(handleSendTicket(tx), newTestRequest(t, http.MethodPost, seedCallum, nil,
		map[string]string{"orgID": seedAcme, "ticketID": seedTicketDraft}))
	wantStatus(t, w, http.StatusConflict)

	// An approved ticket can.
	w = serve(handleSendTicket(tx), newTestRequest(t, http.MethodPost, seedCallum, nil,
		map[string]string{"orgID": seedAcme, "ticketID": seedTicketApproved}))
	wantStatus(t, w, http.StatusOK)

	var ticket models.Ticket
	decodeBody(t, w, &ticket)
	if ticket.Status != models.TicketStatusSent || ticket.SentAt == nil {
		t.Errorf("status = %q, sent_at = %v; want sent with a timestamp", ticket.Status, ticket.SentAt)
	}
	if ticket.SentBy == nil || *ticket.SentBy != seedCallum {
		t.Errorf("sent_by = %v, want callum", ticket.SentBy)
	}
	// Nothing is pushed anywhere yet, so there is no external reference.
	if ticket.ExternalKey != nil || ticket.ExternalURL != nil {
		t.Errorf("external_key = %v, external_url = %v; want both null", ticket.ExternalKey, ticket.ExternalURL)
	}

	// The request still has a draft ticket, so it isn't sent yet.
	requestStatus := func() string {
		var status string
		if err := tx.QueryRow(context.Background(),
			`SELECT status FROM public.requests WHERE id = $1`, seedRequestMixed).Scan(&status); err != nil {
			t.Fatalf("reading request: %v", err)
		}
		return status
	}
	if got := requestStatus(); got != models.RequestStatusNeedsReview {
		t.Errorf("request status = %q, want needs_review while a draft ticket remains", got)
	}

	// maya asked for R3 and callum sent the ticket, so maya is told; callum is not.
	sentNotifications := func(user string) int {
		var n int
		if err := tx.QueryRow(context.Background(), `
			SELECT count(*) FROM public.notifications
			WHERE user_id = $1 AND type = 'ticket-sent' AND description = $2
		`, user, "Your request \u201cdepot visit follow-ups\u201d was sent to Jira").Scan(&n); err != nil {
			t.Fatalf("reading notifications: %v", err)
		}
		return n
	}
	if maya, callum := sentNotifications(seedMaya), sentNotifications(seedCallum); maya != 1 || callum != 0 {
		t.Errorf("ticket-sent notifications = %d for maya, %d for callum; want 1 and 0", maya, callum)
	}

	// Approve and send the remaining ticket: now every ticket is sent, and so is the request.
	path := map[string]string{"orgID": seedAcme, "ticketID": seedTicketDraft}

	// It has no destination yet, so even once approved it can't be sent.
	w = serve(handleApproveTicket(tx), newTestRequest(t, http.MethodPost, seedCallum, nil, path))
	wantStatus(t, w, http.StatusOK)
	if got := requestStatus(); got != models.RequestStatusReady {
		t.Errorf("request status = %q, want ready once nothing is left to review", got)
	}
	w = serve(handleSendTicket(tx), newTestRequest(t, http.MethodPost, seedCallum, nil, path))
	wantStatus(t, w, http.StatusConflict)

	// Give it the organisation's jira connection, then send.
	w = serve(handleUpdateTicket(tx), newTestRequest(t, http.MethodPatch, seedCallum,
		map[string]any{"destination_connection_id": "30000000-0000-4000-8000-000000000002"}, path))
	wantStatus(t, w, http.StatusOK)
	w = serve(handleSendTicket(tx), newTestRequest(t, http.MethodPost, seedCallum, nil, path))
	wantStatus(t, w, http.StatusOK)

	if got := requestStatus(); got != models.RequestStatusSent {
		t.Errorf("request status = %q, want sent once every ticket is sent", got)
	}

	// Sent tickets can't be edited.
	w = serve(handleUpdateTicket(tx), newTestRequest(t, http.MethodPatch, seedCallum,
		map[string]any{"title": "too late"}, path))
	wantStatus(t, w, http.StatusConflict)
}

// Reads the status of a request straight from the database.
func requestStatusOf(t *testing.T, tx pgx.Tx, requestID string) string {
	t.Helper()
	var status string
	if err := tx.QueryRow(context.Background(),
		`SELECT status FROM public.requests WHERE id = $1`, requestID).Scan(&status); err != nil {
		t.Fatalf("reading request: %v", err)
	}
	return status
}

// A request's status follows its tickets through every handler that moves one (see syncRequestStatus).
func TestRequestStatus_FollowsTickets(t *testing.T) {
	tx := testTx(t)

	// A new request has no tickets: drafting.
	w := serve(handleCreateRequest(tx), newTestRequest(t, http.MethodPost, seedDev,
		map[string]any{"mode": "quick", "raw_input": "let customers rename their units"},
		map[string]string{"orgID": seedAcme}))
	wantStatus(t, w, http.StatusCreated)
	var req models.RequestDTO
	decodeBody(t, w, &req)
	reqPath := map[string]string{"orgID": seedAcme, "requestID": req.ID}

	want := func(step, status string) {
		t.Helper()
		if got := requestStatusOf(t, tx, req.ID); got != status {
			t.Errorf("after %s: request status = %q, want %q", step, got, status)
		}
	}
	addTicket := func(title string) map[string]string {
		t.Helper()
		w := serve(handleCreateTicket(tx), newTestRequest(t, http.MethodPost, seedDev, map[string]any{"title": title}, reqPath))
		wantStatus(t, w, http.StatusCreated)
		var ticket models.Ticket
		decodeBody(t, w, &ticket)
		return map[string]string{"orgID": seedAcme, "ticketID": ticket.ID}
	}
	do := func(h http.HandlerFunc, method string, body any, path map[string]string) {
		t.Helper()
		wantStatus(t, serve(h, newTestRequest(t, method, seedMaya, body, path)), http.StatusOK)
	}
	want("creating the request", models.RequestStatusDrafting)

	// A draft ticket is something to review.
	a := addTicket("rename a unit from the unit page")
	want("adding a ticket", models.RequestStatusNeedsReview)

	// Its only ticket approved: ready. Both the detail and the list say so.
	do(handleApproveTicket(tx), http.MethodPost, nil, a)
	want("approving the only ticket", models.RequestStatusReady)

	w = serve(handleFetchRequest(tx), newTestRequest(t, http.MethodGet, seedDev, nil, reqPath))
	wantStatus(t, w, http.StatusOK)
	var detail models.RequestDetailDTO
	decodeBody(t, w, &detail)
	if detail.Status != models.RequestStatusReady || detail.TicketCount != 1 {
		t.Errorf("detail = status %q, ticket_count %d; want ready, 1", detail.Status, detail.TicketCount)
	}
	r := newTestRequest(t, http.MethodGet, seedDev, nil, map[string]string{"orgID": seedAcme})
	r.URL.RawQuery = "status=ready&mine=1"
	w = serve(handleListRequests(tx), r)
	wantStatus(t, w, http.StatusOK)
	var listed []models.RequestDTO
	decodeBody(t, w, &listed)
	if len(listed) != 1 || listed[0].ID != req.ID {
		t.Errorf("dev's ready requests = %+v, want only the new one", listed)
	}

	// A second draft pulls it back to needs_review, until that one is decided too.
	b := addTicket("rename units in bulk from a csv")
	want("adding a second ticket", models.RequestStatusNeedsReview)
	do(handleRejectTicket(tx), http.MethodPost, nil, b)
	want("rejecting the second ticket", models.RequestStatusReady)

	// Un-approving is a status change like any other.
	do(handleUpdateTicket(tx), http.MethodPatch, map[string]any{"status": "draft"}, a)
	want("un-approving", models.RequestStatusNeedsReview)

	// Every ticket rejected: nothing usable has been produced, so drafting.
	do(handleRejectTicket(tx), http.MethodPost, nil, a)
	want("rejecting every ticket", models.RequestStatusDrafting)

	// Restore, approve and send one: sent, with the other still rejected.
	do(handleUpdateTicket(tx), http.MethodPatch, map[string]any{"status": "needs_review"}, a)
	want("restoring a rejected ticket", models.RequestStatusNeedsReview)
	do(handleApproveTicket(tx), http.MethodPost, nil, a)
	want("approving again", models.RequestStatusReady)
	do(handleSendTicket(tx), http.MethodPost, nil, a)
	want("sending", models.RequestStatusSent)

	// A discarded request is left alone whatever happens to its tickets.
	// R3 (one approved ticket, one draft) is discarded, then its draft is approved.
	do(handleUpdateRequest(tx), http.MethodPatch, map[string]any{"status": "discarded"},
		map[string]string{"orgID": seedAcme, "requestID": seedRequestMixed})
	do(handleApproveTicket(tx), http.MethodPost, nil, map[string]string{"orgID": seedAcme, "ticketID": seedTicketDraft})
	if got := requestStatusOf(t, tx, seedRequestMixed); got != models.RequestStatusDiscarded {
		t.Errorf("discarded request = %q after approving its ticket, want it to stay discarded", got)
	}
}

// Every seeded request already obeys the rule, so the demo data and the handlers agree.
func TestRequestStatus_SeedObeysRule(t *testing.T) {
	tx := testTx(t)

	rows, err := tx.Query(context.Background(), `SELECT id::text, status FROM public.requests ORDER BY id`)
	if err != nil {
		t.Fatalf("reading requests: %v", err)
	}
	seeded := map[string]string{}
	ids := []string{}
	for rows.Next() {
		var id, status string
		if err := rows.Scan(&id, &status); err != nil {
			t.Fatalf("reading requests: %v", err)
		}
		seeded[id] = status
		ids = append(ids, id)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		t.Fatalf("reading requests: %v", err)
	}

	for _, id := range ids {
		got, err := syncRequestStatus(context.Background(), tx, id)
		if err != nil {
			t.Fatalf("syncing %s: %v", id, err)
		}
		if got != seeded[id] {
			t.Errorf("seeded request %s is %q, but its tickets make it %q", id, seeded[id], got)
		}
	}
}

// Undo: an admin can put an approved or rejected ticket back to needs_review.
func TestUpdateTicket_StatusBackToNeedsReview(t *testing.T) {
	tx := testTx(t)
	path := map[string]string{"orgID": seedAcme, "ticketID": seedTicketNeedsReview} // T1, on R2
	patch := func(user string, status string, want int) models.Ticket {
		t.Helper()
		w := serve(handleUpdateTicket(tx), newTestRequest(t, http.MethodPatch, user, map[string]any{"status": status}, path))
		wantStatus(t, w, want)
		var ticket models.Ticket
		if want == http.StatusOK {
			decodeBody(t, w, &ticket)
		}
		return ticket
	}

	// It is already needs_review: there is no decision to undo.
	patch(seedMaya, "needs_review", http.StatusConflict)

	// Approve, then undo. Members can't; admins can; approved_by is cleared.
	wantStatus(t, serve(handleApproveTicket(tx), newTestRequest(t, http.MethodPost, seedMaya, nil, path)), http.StatusOK)
	patch(seedDev, "needs_review", http.StatusForbidden)
	ticket := patch(seedMaya, "needs_review", http.StatusOK)
	if ticket.Status != models.TicketStatusNeedsReview || ticket.ApprovedBy != nil {
		t.Errorf("after undoing approval: status %q, approved_by %v; want needs_review, null", ticket.Status, ticket.ApprovedBy)
	}

	// Reject, then undo.
	wantStatus(t, serve(handleRejectTicket(tx), newTestRequest(t, http.MethodPost, seedMaya, nil, path)), http.StatusOK)
	if ticket = patch(seedMaya, "needs_review", http.StatusOK); ticket.Status != models.TicketStatusNeedsReview {
		t.Errorf("after undoing rejection: status %q, want needs_review", ticket.Status)
	}

	// Both undos are in the audit trail as edits that say what changed.
	var fromApproved, fromRejected int
	if err := tx.QueryRow(context.Background(), `
		SELECT count(*) FILTER (WHERE payload->>'from_status' = 'approved'),
			count(*) FILTER (WHERE payload->>'from_status' = 'rejected')
		FROM public.ticket_events
		WHERE ticket_id = $1 AND kind = 'edited' AND actor_id = $2
			AND payload->>'to_status' = 'needs_review' AND payload->'fields' = '["status"]'::jsonb
	`, seedTicketNeedsReview, seedMaya).Scan(&fromApproved, &fromRejected); err != nil {
		t.Fatalf("reading events: %v", err)
	}
	if fromApproved != 1 || fromRejected != 1 {
		t.Errorf("status-change events = %d from approved, %d from rejected; want 1 of each", fromApproved, fromRejected)
	}

	// A draft can't be pushed forward to needs_review this way, and other statuses are still refused.
	draft := map[string]string{"orgID": seedAcme, "ticketID": seedTicketDraft}
	wantStatus(t, serve(handleUpdateTicket(tx), newTestRequest(t, http.MethodPatch, seedMaya, map[string]any{"status": "needs_review"}, draft)), http.StatusConflict)
	patch(seedMaya, "approved", http.StatusUnprocessableEntity)
}
