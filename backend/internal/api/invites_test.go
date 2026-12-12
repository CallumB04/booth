package api

import (
	"net/http"
	"testing"

	"github.com/CallumB04/ticket-system/backend/internal/models"
)

func TestPreviewInvite(t *testing.T) {
	tx := testTx(t)

	preview := func(user, token string, want int) models.InvitePreviewDTO {
		t.Helper()
		w := serve(handlePreviewInvite(tx), newTestRequest(t, http.MethodGet, user, nil, map[string]string{"token": token}))
		wantStatus(t, w, want)
		var out models.InvitePreviewDTO
		if want == http.StatusOK {
			decodeBody(t, w, &out)
		}
		return out
	}

	// A pending invite, seen by the person it is for (who is not in Acme yet).
	got := preview(seedPriya, seedInvitePriyaToken, http.StatusOK)
	want := models.InvitePreviewDTO{
		OrganisationName: "Acme Robotics", Role: "member", Email: "priya@booth.test",
		Expired: false, Accepted: false, InvitedByName: "Callum Burgoyne",
	}
	if got != want {
		t.Errorf("pending invite = %+v, want %+v", got, want)
	}

	// Any authenticated user holding the token can see it.
	if got := preview(seedDev, seedInvitePriyaToken, http.StatusOK); got != want {
		t.Errorf("pending invite seen by someone else = %+v, want %+v", got, want)
	}

	// Expired and accepted invites are still described, so the page can say why they can't be used.
	if got := preview(seedPriya, seedInviteExpired, http.StatusOK); !got.Expired || got.Accepted || got.InvitedByName != "Maya Chen" {
		t.Errorf("expired invite = %+v, want expired, not accepted, invited by Maya Chen", got)
	}
	if got := preview(seedCallum, "seedtokenaccepted00000000000000000000000000000003", http.StatusOK); !got.Accepted || got.OrganisationName != "Northwind Studio" {
		t.Errorf("accepted invite = %+v, want accepted, Northwind Studio", got)
	}

	// Accepting flips it to accepted.
	w := serve(handleAcceptInvite(tx), newTestRequest(t, http.MethodPost, seedPriya, map[string]any{"token": seedInvitePriyaToken}, nil))
	wantStatus(t, w, http.StatusOK)
	if got := preview(seedPriya, seedInvitePriyaToken, http.StatusOK); !got.Accepted {
		t.Errorf("invite after accepting = %+v, want accepted", got)
	}

	// Unknown tokens are not found.
	preview(seedPriya, "nosuchtoken", http.StatusNotFound)
}
