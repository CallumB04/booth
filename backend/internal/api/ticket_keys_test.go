package api

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/CallumB04/ticket-system/backend/internal/models"
)

const seedRequestNorthwind = "50000000-0000-4000-8000-000000000007" // R7: Northwind, needs_review

// Adds a ticket by hand through the API and returns it.
func addTicket(t *testing.T, h http.HandlerFunc, user, orgID, requestID, title string) models.Ticket {
	t.Helper()
	w := serve(h, newTestRequest(t, http.MethodPost, user, map[string]any{"title": title},
		map[string]string{"orgID": orgID, "requestID": requestID}))
	wantStatus(t, w, http.StatusCreated)
	var ticket models.Ticket
	decodeBody(t, w, &ticket)
	return ticket
}

func TestTicketNumbers_ConsecutivePerOrganisation(t *testing.T) {
	tx := testTx(t)
	ctx := context.Background()

	counter := func(orgID string) int {
		var n int
		if err := tx.QueryRow(ctx, `SELECT ticket_counter FROM public.organisations WHERE id = $1`, orgID).Scan(&n); err != nil {
			t.Fatalf("reading counter: %v", err)
		}
		return n
	}
	acmeBefore, nwBefore := counter(seedAcme), counter(seedNorthwind)

	// Two tickets in Acme get the next two numbers, one after the other.
	a1 := addTicket(t, handleCreateTicket(tx), seedCallum, seedAcme, seedRequestMixed, "first new ticket")
	a2 := addTicket(t, handleCreateTicket(tx), seedMaya, seedAcme, seedRequestMixed, "second new ticket")
	if a1.Number != acmeBefore+1 || a2.Number != acmeBefore+2 {
		t.Errorf("acme numbers = %d, %d; want %d, %d", a1.Number, a2.Number, acmeBefore+1, acmeBefore+2)
	}
	if a1.Key != fmt.Sprintf("ACM-%d", a1.Number) || a2.Key != fmt.Sprintf("ACM-%d", a2.Number) {
		t.Errorf("acme keys = %q, %q", a1.Key, a2.Key)
	}

	// Northwind counts on its own: Acme's inserts didn't move it.
	n1 := addTicket(t, handleCreateTicket(tx), seedCallum, seedNorthwind, seedRequestNorthwind, "northwind ticket")
	if n1.Number != nwBefore+1 || n1.Key != fmt.Sprintf("NOR-%d", nwBefore+1) {
		t.Errorf("northwind ticket = %d %q, want %d NOR-%d", n1.Number, n1.Key, nwBefore+1, nwBefore+1)
	}
	if counter(seedAcme) != acmeBefore+2 || counter(seedNorthwind) != nwBefore+1 {
		t.Errorf("counters = %d, %d; want %d, %d", counter(seedAcme), counter(seedNorthwind), acmeBefore+2, nwBefore+1)
	}

	// A number given by the caller is ignored; the trigger always assigns the next one.
	var forced int
	if err := tx.QueryRow(ctx, `
		INSERT INTO public.tickets (organisation_id, request_id, title, number)
		VALUES ($1, $2, 'sneaky', 1)
		RETURNING number
	`, seedAcme, seedRequestMixed).Scan(&forced); err != nil {
		t.Fatalf("inserting: %v", err)
	}
	if forced != acmeBefore+3 {
		t.Errorf("forced number = %d, want %d", forced, acmeBefore+3)
	}

	// (organisation, number) is unique, and a number can't be changed afterwards.
	if _, err := tx.Exec(ctx, `SAVEPOINT s`); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `UPDATE public.tickets SET number = $2 WHERE id = $1`, a2.ID, a1.Number); err == nil {
		t.Errorf("changing a ticket's number succeeded, want an error")
	}
	if _, err := tx.Exec(ctx, `ROLLBACK TO SAVEPOINT s`); err != nil {
		t.Fatal(err)
	}

	// Deleting the newest ticket doesn't give its number back.
	if _, err := tx.Exec(ctx, `DELETE FROM public.tickets WHERE number = $1 AND organisation_id = $2`, forced, seedAcme); err != nil {
		t.Fatal(err)
	}
	a4 := addTicket(t, handleCreateTicket(tx), seedCallum, seedAcme, seedRequestMixed, "after a delete")
	if a4.Number != acmeBefore+4 {
		t.Errorf("number after delete = %d, want %d (never reused)", a4.Number, acmeBefore+4)
	}
}

func TestDefaultTicketPrefix(t *testing.T) {
	tx := testTx(t)
	cases := map[string]string{
		"Acme Robotics":    "ACM",
		"Northwind Studio": "NOR",
		"Q":                "QXX",
		"3M":               "MXX",
		"42":               "TKT",
		"é & co":           "COX",
		"  ab  ":           "ABX",
	}
	for name, want := range cases {
		var got string
		if err := tx.QueryRow(context.Background(), `SELECT public.default_ticket_prefix($1)`, name).Scan(&got); err != nil {
			t.Fatalf("%q: %v", name, err)
		}
		if got != want {
			t.Errorf("default_ticket_prefix(%q) = %q, want %q", name, got, want)
		}
	}

	// A new organisation gets one without asking.
	w := serve(handleCreateOrganisation(tx), newTestRequest(t, http.MethodPost, seedDev, map[string]any{"name": "Globex Corporation"}, nil))
	wantStatus(t, w, http.StatusCreated)
	var org models.OrganisationDTO
	decodeBody(t, w, &org)
	if org.TicketPrefix != "GLO" {
		t.Errorf("new organisation prefix = %q, want GLO", org.TicketPrefix)
	}
}

func TestTicketKeys_InDTOs(t *testing.T) {
	tx := testTx(t)

	// Detail.
	w := serve(handleFetchTicket(tx), newTestRequest(t, http.MethodGet, seedCallum, nil,
		map[string]string{"orgID": seedAcme, "ticketID": seedTicketNeedsReview}))
	wantStatus(t, w, http.StatusOK)
	var detail models.TicketDetailDTO
	decodeBody(t, w, &detail)
	if detail.Number <= 0 || detail.Key != fmt.Sprintf("ACM-%d", detail.Number) {
		t.Errorf("detail number %d key %q", detail.Number, detail.Key)
	}

	// List: every ticket has a key with the organisation's prefix, and numbers are unique.
	w = serve(handleListTickets(tx), newTestRequest(t, http.MethodGet, seedCallum, nil, acme()))
	wantStatus(t, w, http.StatusOK)
	var list []models.Ticket
	decodeBody(t, w, &list)
	seen := map[int]bool{}
	for _, tk := range list {
		if tk.Key != fmt.Sprintf("ACM-%d", tk.Number) || seen[tk.Number] {
			t.Fatalf("ticket %s: number %d key %q (duplicate: %v)", tk.ID, tk.Number, tk.Key, seen[tk.Number])
		}
		seen[tk.Number] = true
	}

	// Request detail embeds tickets with keys too.
	w = serve(handleFetchRequest(tx), newTestRequest(t, http.MethodGet, seedCallum, nil, acme("requestID", seedRequestMixed)))
	wantStatus(t, w, http.StatusOK)
	var req models.RequestDetailDTO
	decodeBody(t, w, &req)
	for _, tk := range req.Tickets {
		if !strings.HasPrefix(tk.Key, "ACM-") {
			t.Errorf("request ticket key = %q", tk.Key)
		}
	}

	// Approving returns the key as well (RETURNING path).
	w = serve(handleApproveTicket(tx), newTestRequest(t, http.MethodPost, seedCallum, nil,
		map[string]string{"orgID": seedAcme, "ticketID": seedTicketNeedsReview}))
	wantStatus(t, w, http.StatusOK)
	var approved models.Ticket
	decodeBody(t, w, &approved)
	if approved.Key != detail.Key {
		t.Errorf("approved key = %q, want %q", approved.Key, detail.Key)
	}
}

func TestOrganisationTicketPrefix_ValidateAndChange(t *testing.T) {
	tx := testTx(t)
	patch := func(user string, prefix any) *models.OrganisationDTO {
		t.Helper()
		w := serve(handleUpdateOrganisation(tx), newTestRequest(t, http.MethodPatch, user,
			map[string]any{"ticket_prefix": prefix}, acme()))
		if w.Code != http.StatusOK {
			return nil
		}
		var org models.OrganisationDTO
		decodeBody(t, w, &org)
		return &org
	}

	// The seeded prefix is in the DTO.
	w := serve(handleFetchOrganisations(tx), newTestRequest(t, http.MethodGet, seedCallum, nil, nil))
	var orgs []models.OrganisationDTO
	decodeBody(t, w, &orgs)
	for _, o := range orgs {
		want := map[string]string{seedAcme: "ACM", seedNorthwind: "NOR"}[o.ID]
		if o.TicketPrefix != want {
			t.Errorf("%s prefix = %q, want %q", o.Name, o.TicketPrefix, want)
		}
		wantNext := map[string]int{seedAcme: 149, seedNorthwind: 33}[o.ID]
		if o.NextTicketNumber != wantNext {
			t.Errorf("%s next_ticket_number = %d, want %d", o.Name, o.NextTicketNumber, wantNext)
		}
	}

	// Bad formats are 422.
	for _, bad := range []any{"A", "TOOLONG", "1AB", "AB-C", "", "A B", 12} {
		w := serve(handleUpdateOrganisation(tx), newTestRequest(t, http.MethodPatch, seedCallum,
			map[string]any{"ticket_prefix": bad}, acme()))
		if bad == 12 {
			wantStatus(t, w, http.StatusBadRequest)
			continue
		}
		wantStatus(t, w, http.StatusUnprocessableEntity)
	}

	// A plain member can't change it.
	w = serve(handleUpdateOrganisation(tx), newTestRequest(t, http.MethodPatch, seedDev,
		map[string]any{"ticket_prefix": "ROBO"}, acme()))
	wantStatus(t, w, http.StatusForbidden)

	// An admin can; it is trimmed and uppercased, and every key follows.
	org := patch(seedMaya, " robo ")
	if org == nil || org.TicketPrefix != "ROBO" {
		t.Fatalf("updated org = %+v, want prefix ROBO", org)
	}
	w = serve(handleFetchTicket(tx), newTestRequest(t, http.MethodGet, seedCallum, nil,
		map[string]string{"orgID": seedAcme, "ticketID": seedTicketDraft}))
	var detail models.TicketDetailDTO
	decodeBody(t, w, &detail)
	if detail.Key != fmt.Sprintf("ROBO-%d", detail.Number) {
		t.Errorf("key after prefix change = %q", detail.Key)
	}
	if org := patch(seedCallum, "ACM"); org == nil || org.TicketPrefix != "ACM" {
		t.Errorf("changing back = %+v", org)
	}
}

func TestFetchTicketByKey(t *testing.T) {
	tx := testTx(t)

	var number int
	if err := tx.QueryRow(context.Background(), `SELECT number FROM public.tickets WHERE id = $1`, seedTicketNeedsReview).Scan(&number); err != nil {
		t.Fatal(err)
	}
	get := func(user, orgID, key string) *httpResult {
		w := serve(handleFetchTicketByKey(tx), newTestRequest(t, http.MethodGet, user, nil,
			map[string]string{"orgID": orgID, "key": key}))
		return &httpResult{w.Code, w.Body.Bytes()}
	}

	// Any case works.
	for _, key := range []string{fmt.Sprintf("ACM-%d", number), fmt.Sprintf("acm-%d", number)} {
		res := get(seedDev, seedAcme, key)
		if res.code != http.StatusOK || !strings.Contains(string(res.body), `"id":"`+seedTicketNeedsReview+`"`) ||
			!strings.Contains(string(res.body), `"events":[`) {
			t.Errorf("GET by-key %s = %d %s", key, res.code, res.body)
		}
	}

	// Unknown numbers, the wrong prefix, malformed keys and other organisations are 404.
	for _, key := range []string{"ACM-99999", fmt.Sprintf("NOR-%d", number), "ACM", "ACM-0", "12", "ACM-1-2"} {
		if res := get(seedCallum, seedAcme, key); res.code != http.StatusNotFound {
			t.Errorf("GET by-key %s = %d, want 404", key, res.code)
		}
	}

	// Non-members can't see the organisation at all.
	if res := get(seedPriya, seedAcme, "ACM-1"); res.code != http.StatusNotFound {
		t.Errorf("non-member = %d, want 404", res.code)
	}
}

type httpResult struct {
	code int
	body []byte
}

func TestListTickets_SearchByKey(t *testing.T) {
	tx := testTx(t)

	var number int
	var title string
	if err := tx.QueryRow(context.Background(), `SELECT number, title FROM public.tickets WHERE id = $1`, seedTicketNeedsReview).Scan(&number, &title); err != nil {
		t.Fatal(err)
	}
	search := func(q string) []models.Ticket {
		t.Helper()
		r := newTestRequest(t, http.MethodGet, seedCallum, nil, acme())
		r.URL.RawQuery = "q=" + url.QueryEscape(q)
		w := serve(handleListTickets(tx), r)
		wantStatus(t, w, http.StatusOK)
		var got []models.Ticket
		decodeBody(t, w, &got)
		return got
	}

	// The exact key comes first, whatever the case, and every result starts with it.
	for _, q := range []string{fmt.Sprintf("acm-%d", number), fmt.Sprintf("ACM-%d", number)} {
		got := search(q)
		if len(got) == 0 || got[0].ID != seedTicketNeedsReview {
			t.Fatalf("q=%s: first result = %+v", q, got)
		}
		for _, tk := range got {
			if !strings.HasPrefix(tk.Key, fmt.Sprintf("ACM-%d", number)) && !strings.Contains(strings.ToLower(tk.Title), strings.ToLower(q)) {
				t.Errorf("q=%s matched %s %q", q, tk.Key, tk.Title)
			}
		}
	}

	// A bare number finds that ticket first.
	if got := search(fmt.Sprint(number)); len(got) == 0 || got[0].ID != seedTicketNeedsReview {
		t.Errorf("q=%d: first result = %+v", number, got)
	}

	// Titles still match.
	if got := search(title[:12]); len(got) == 0 {
		t.Errorf("q=%q found nothing", title[:12])
	}

	// Nothing matches a key of another prefix or wildcard characters.
	if got := search("NOR-1"); len(got) != 0 {
		t.Errorf("q=NOR-1 = %d results, want 0", len(got))
	}
	// "a%e" would match most titles as a pattern; typed by a person it is literal.
	if got := search("a%e"); len(got) != 0 {
		t.Errorf("q=a%%e = %d results, want 0", len(got))
	}
}

// Concurrent inserts into one organisation each get their own number. This needs real
// commits on separate connections, so it works in a throwaway organisation that is
// deleted (with everything in it) when the test ends.
func TestTicketNumbers_ConcurrentInsertsDontCollide(t *testing.T) {
	testTx(t) // skips without TEST_DATABASE_URL and opens the pool
	ctx := context.Background()

	var orgID, requestID string
	if err := testPool.QueryRow(ctx, `
		INSERT INTO public.organisations (name, created_by) VALUES ('Concurrency Test Ltd', $1) RETURNING id::text
	`, seedCallum).Scan(&orgID); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = testPool.Exec(ctx, `DELETE FROM public.organisations WHERE id = $1`, orgID) })
	if err := testPool.QueryRow(ctx, `
		INSERT INTO public.requests (organisation_id, mode, raw_input) VALUES ($1, 'quick', 'x') RETURNING id::text
	`, orgID).Scan(&requestID); err != nil {
		t.Fatal(err)
	}

	const n = 12
	numbers := make(chan int, n)
	errs := make(chan error, n)
	for i := 0; i < n; i++ {
		go func(i int) {
			var num int
			err := testPool.QueryRow(ctx, `
				INSERT INTO public.tickets (organisation_id, request_id, title) VALUES ($1, $2, $3) RETURNING number
			`, orgID, requestID, fmt.Sprint("ticket ", i)).Scan(&num)
			if err != nil {
				errs <- err
				return
			}
			numbers <- num
		}(i)
	}
	seen := map[int]bool{}
	for i := 0; i < n; i++ {
		select {
		case err := <-errs:
			t.Fatalf("concurrent insert: %v", err)
		case num := <-numbers:
			if seen[num] {
				t.Fatalf("number %d given out twice", num)
			}
			seen[num] = true
		}
	}
	for i := 1; i <= n; i++ {
		if !seen[i] {
			t.Errorf("number %d missing; got %v", i, seen)
		}
	}
	var counter int
	if err := testPool.QueryRow(ctx, `SELECT ticket_counter FROM public.organisations WHERE id = $1`, orgID).Scan(&counter); err != nil || counter != n {
		t.Errorf("counter = %d (%v), want %d", counter, err, n)
	}
	var prefix string
	if err := testPool.QueryRow(ctx, `SELECT ticket_prefix FROM public.organisations WHERE id = $1`, orgID).Scan(&prefix); err != nil || prefix != "CON" {
		t.Errorf("prefix = %q (%v), want CON", prefix, err)
	}
}
