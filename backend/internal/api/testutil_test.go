package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"sync"
	"testing"

	"github.com/CallumB04/ticket-system/backend/internal/auth"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Fixed ids from supabase/seed.sql.
const (
	seedCallum = "00000000-0000-4000-8000-000000000001" // Acme owner, Northwind member
	seedMaya   = "00000000-0000-4000-8000-000000000002" // Acme admin
	seedDev    = "00000000-0000-4000-8000-000000000003" // Acme member
	seedPriya  = "00000000-0000-4000-8000-000000000004" // Northwind owner, not in Acme

	seedAcme      = "10000000-0000-4000-8000-000000000001"
	seedNorthwind = "10000000-0000-4000-8000-000000000002"

	seedRequestMixed = "50000000-0000-4000-8000-000000000003" // R3: one approved ticket, one draft, so needs_review

	seedTicketNeedsReview = "60000000-0000-4000-8000-000000000001" // T1
	seedTicketApproved    = "60000000-0000-4000-8000-000000000003" // T3 (on R3)
	seedTicketDraft       = "60000000-0000-4000-8000-000000000004" // T4 (on R3)
)

var (
	testPool     *pgxpool.Pool
	testPoolOnce sync.Once
	testPoolErr  error
)

// Returns a transaction on the seeded local database that is rolled back when the test ends,
// so tests never leave anything behind. Handlers accept it because pgx.Tx satisfies db.Querier.
// The test is skipped when TEST_DATABASE_URL is unset (see `make test`).
func testTx(t *testing.T) pgx.Tx {
	t.Helper()

	dbURL := os.Getenv("TEST_DATABASE_URL")
	if dbURL == "" {
		t.Skip("TEST_DATABASE_URL is not set; skipping integration test (run `make test` with the local stack up)")
	}

	// One pool for the whole package.
	testPoolOnce.Do(func() {
		testPool, testPoolErr = pgxpool.New(context.Background(), dbURL)
	})
	if testPoolErr != nil {
		t.Fatalf("connecting to TEST_DATABASE_URL: %v", testPoolErr)
	}

	tx, err := testPool.Begin(context.Background())
	if err != nil {
		t.Fatalf("beginning transaction: %v", err)
	}
	t.Cleanup(func() { _ = tx.Rollback(context.Background()) })

	return tx
}

// Marks the request as authenticated as the given user, the way AuthMiddleware would.
func asUser(r *http.Request, userID string) *http.Request {
	return r.WithContext(context.WithValue(r.Context(), auth.UserIDKey, userID))
}

// Builds an authenticated request with a JSON body (nil for no body) and path values.
func newTestRequest(t *testing.T, method, userID string, body any, pathValues map[string]string) *http.Request {
	t.Helper()

	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("encoding body: %v", err)
		}
	}

	r := httptest.NewRequest(method, "/", &buf)
	for name, value := range pathValues {
		r.SetPathValue(name, value)
	}
	return asUser(r, userID)
}

// Runs a handler and returns the recorded response.
func serve(h http.HandlerFunc, r *http.Request) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h(w, r)
	return w
}

// Fails the test unless the response has the wanted status code.
func wantStatus(t *testing.T, w *httptest.ResponseRecorder, want int) {
	t.Helper()
	if w.Code != want {
		t.Fatalf("status = %d, want %d; body: %s", w.Code, want, w.Body.String())
	}
}

// Decodes the JSON response body into dst.
func decodeBody[T any](t *testing.T, w *httptest.ResponseRecorder, dst *T) {
	t.Helper()
	if err := json.Unmarshal(w.Body.Bytes(), dst); err != nil {
		t.Fatalf("decoding response: %v; body: %s", err, w.Body.String())
	}
}
