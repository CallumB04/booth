package api

import (
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/CallumB04/ticket-system/backend/internal/models"
)

func TestCreateRequest_ChatCreatesFirstMessage(t *testing.T) {
	tx := testTx(t)

	const input = "the export button does nothing on the invoices page"
	w := serve(handleCreateRequest(tx), newTestRequest(t, http.MethodPost, seedCallum,
		map[string]any{"mode": "chat", "raw_input": input},
		map[string]string{"orgID": seedAcme}))
	wantStatus(t, w, http.StatusCreated)

	var created models.RequestDTO
	decodeBody(t, w, &created)

	if created.Status != models.RequestStatusDrafting || created.Mode != models.RequestModeChat || created.Source != "web" {
		t.Errorf("created request = status %q, mode %q, source %q; want drafting, chat, web", created.Status, created.Mode, created.Source)
	}
	if created.Requester == nil || created.Requester.ID != seedCallum {
		t.Errorf("requester = %+v, want callum", created.Requester)
	}
	if created.TicketCount != 0 {
		t.Errorf("ticket_count = %d, want 0", created.TicketCount)
	}

	// The raw input is stored as the first message of the thread, from the user.
	var (
		count         int
		role, content string
	)
	err := tx.QueryRow(context.Background(), `
		SELECT count(*), min(role), min(content)
		FROM public.request_messages
		WHERE request_id = $1
	`, created.ID).Scan(&count, &role, &content)
	if err != nil {
		t.Fatalf("reading messages: %v", err)
	}
	if count != 1 || role != "user" || content != input {
		t.Errorf("messages = %d (role %q, content %q), want 1 user message with the raw input", count, role, content)
	}

	// The detail endpoint returns the thread, and empty arrays rather than null.
	w = serve(handleFetchRequest(tx), newTestRequest(t, http.MethodGet, seedCallum, nil,
		map[string]string{"orgID": seedAcme, "requestID": created.ID}))
	wantStatus(t, w, http.StatusOK)

	var detail models.RequestDetailDTO
	decodeBody(t, w, &detail)
	if len(detail.Messages) != 1 || detail.Tickets == nil || len(detail.Tickets) != 0 {
		t.Errorf("detail = %d messages, tickets %v; want 1 message and an empty tickets array", len(detail.Messages), detail.Tickets)
	}
}

func TestCreateRequest_QuickHasNoMessages_AndValidates(t *testing.T) {
	tx := testTx(t)

	w := serve(handleCreateRequest(tx), newTestRequest(t, http.MethodPost, seedCallum,
		map[string]any{"mode": "quick", "raw_input": "please add csv export"},
		map[string]string{"orgID": seedAcme}))
	wantStatus(t, w, http.StatusCreated)

	var created models.RequestDTO
	decodeBody(t, w, &created)

	var count int
	if err := tx.QueryRow(context.Background(),
		`SELECT count(*) FROM public.request_messages WHERE request_id = $1`, created.ID).Scan(&count); err != nil {
		t.Fatalf("reading messages: %v", err)
	}
	if count != 0 {
		t.Errorf("messages = %d, want 0 for quick mode", count)
	}

	// Unknown mode and empty input are rejected.
	w = serve(handleCreateRequest(tx), newTestRequest(t, http.MethodPost, seedCallum,
		map[string]any{"mode": "telepathy", "raw_input": "  "},
		map[string]string{"orgID": seedAcme}))
	wantStatus(t, w, http.StatusUnprocessableEntity)
}

func TestRequests_NonMemberGetsNotFound(t *testing.T) {
	tx := testTx(t)

	// priya is not a member of Acme, so Acme must look like it doesn't exist.
	w := serve(handleListRequests(tx), newTestRequest(t, http.MethodGet, seedPriya, nil,
		map[string]string{"orgID": seedAcme}))
	wantStatus(t, w, http.StatusNotFound)

	// callum is in both organisations, but an Acme request isn't reachable through Northwind.
	w = serve(handleFetchRequest(tx), newTestRequest(t, http.MethodGet, seedCallum, nil,
		map[string]string{"orgID": seedNorthwind, "requestID": seedRequestMixed}))
	wantStatus(t, w, http.StatusNotFound)
}

func TestListRequests_Search(t *testing.T) {
	tx := testTx(t)

	search := func(user, query string) []models.RequestDTO {
		t.Helper()
		r := newTestRequest(t, http.MethodGet, user, nil, map[string]string{"orgID": seedAcme})
		r.URL.RawQuery = query
		w := serve(handleListRequests(tx), r)
		wantStatus(t, w, http.StatusOK)
		var out []models.RequestDTO
		decodeBody(t, w, &out)
		return out
	}
	has := func(requests []models.RequestDTO, id string) bool {
		for _, r := range requests {
			if r.ID == id {
				return true
			}
		}
		return false
	}

	// Two requests whose text only they contain: one matched by title, one by raw input.
	// The second has a literal % and _ in it.
	create := func(title *string, raw string) string {
		t.Helper()
		w := serve(handleCreateRequest(tx), newTestRequest(t, http.MethodPost, seedDev,
			map[string]any{"mode": "quick", "raw_input": raw, "title": title},
			map[string]string{"orgID": seedAcme}))
		wantStatus(t, w, http.StatusCreated)
		var created models.RequestDTO
		decodeBody(t, w, &created)
		return created.ID
	}
	title := "Zyxwvut Gateway Outage"
	byTitle := create(&title, "the gateway is down again")
	byRaw := create(nil, "discount shows 100%_off for the qqfrobnicate plan")

	// Case-insensitive, on the title or the raw input.
	if got := search(seedCallum, "q=zyxWVUT+gate"); len(got) != 1 || got[0].ID != byTitle {
		t.Errorf("q=zyxWVUT gate = %d requests, want only the one with that title", len(got))
	}
	if got := search(seedCallum, "q=QQFROBNICATE"); len(got) != 1 || got[0].ID != byRaw {
		t.Errorf("q=QQFROBNICATE = %d requests, want only the one with that raw input", len(got))
	}

	// % and _ are matched literally, not as wildcards.
	if got := search(seedCallum, "q=100%25_off"); len(got) != 1 || got[0].ID != byRaw {
		t.Errorf("q=100%%_off = %d requests, want only the one containing it", len(got))
	}
	if got := search(seedCallum, "q=100%25xoff"); len(got) != 0 {
		t.Errorf("q=100%%xoff = %d requests, want 0", len(got))
	}
	if got := search(seedCallum, "q=zyx_vut"); len(got) != 0 {
		t.Errorf("q=zyx_vut = %d requests, want 0 (_ is not a wildcard)", len(got))
	}
	for _, r := range search(seedCallum, "q=%25") {
		title := ""
		if r.Title != nil {
			title = *r.Title
		}
		if !strings.Contains(title+r.RawInput, "%") {
			t.Errorf("q=%% returned request %s, which has no percent sign in it", r.ID)
		}
	}

	// Combined with the other filters.
	if got := search(seedCallum, "q=qqfrobnicate&mine=1"); len(got) != 0 {
		t.Errorf("q + mine as callum = %d requests, want 0 (dev asked)", len(got))
	}
	if got := search(seedDev, "q=qqfrobnicate&mine=1&status=drafting"); len(got) != 1 {
		t.Errorf("q + mine + status as dev = %d requests, want 1", len(got))
	}
	if got := search(seedDev, "q=qqfrobnicate&status=sent"); len(got) != 0 {
		t.Errorf("q + status=sent = %d requests, want 0", len(got))
	}

	// A seeded request is found by a word from its title; a blank q is no filter at all.
	if got := search(seedCallum, "q=DEPOT+visit"); !has(got, seedRequestMixed) {
		t.Errorf("q=DEPOT visit did not return R3 (%d requests)", len(got))
	}
	if all, blank := search(seedCallum, ""), search(seedCallum, "q=++"); len(all) != len(blank) || len(all) < 3 {
		t.Errorf("blank q = %d requests, no q = %d; want the same", len(blank), len(all))
	}
}
