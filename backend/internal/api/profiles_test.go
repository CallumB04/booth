package api

import (
	"net/http"
	"testing"

	"github.com/CallumB04/ticket-system/backend/internal/models"
)

func TestUpdateProfile_AvatarURL(t *testing.T) {
	tx := testTx(t)
	t.Setenv("SUPABASE_URL", "http://127.0.0.1:58321/")
	own := "http://127.0.0.1:58321/storage/v1/object/public/avatars/" + seedCallum + "/avatar-1765500000000.webp"

	patch := func(body map[string]any) (int, models.UserProfile) {
		t.Helper()
		w := serve(handleUpdateUserProfile(tx), newTestRequest(t, http.MethodPatch, seedCallum, body, nil))
		var p models.UserProfile
		if w.Code == http.StatusOK {
			decodeBody(t, w, &p)
		}
		return w.Code, p
	}

	// A picture in your own folder of this project's avatars bucket is accepted.
	if code, p := patch(map[string]any{"avatar_url": own}); code != http.StatusOK || p.AvatarURL != own {
		t.Fatalf("own avatar = %d %q", code, p.AvatarURL)
	}

	// Anything else is 422, and the stored picture doesn't change.
	for _, bad := range []string{
		"https://i.pravatar.cc/160?img=12",
		"https://evil.test/storage/v1/object/public/avatars/" + seedCallum + "/a.png",
		"http://127.0.0.1:58321/storage/v1/object/public/logos/" + seedCallum + "/a.png",
		"http://127.0.0.1:58321/storage/v1/object/public/avatars/" + seedMaya + "/avatar-1.png",
		"http://127.0.0.1:58321/storage/v1/object/public/avatars/" + seedCallum + "/",
		"http://127.0.0.1:58321/storage/v1/object/public/avatars/" + seedCallum + "/../" + seedMaya + "/a.png",
		"http://127.0.0.1:58321/storage/v1/object/public/avatars/" + seedCallum + "/a.png?download=1",
		"http://127.0.0.1:58321/storage/v1/object/public/avatars/a.png",
		"javascript:alert(1)",
	} {
		if code, _ := patch(map[string]any{"avatar_url": bad}); code != http.StatusUnprocessableEntity {
			t.Errorf("avatar_url %q = %d, want 422", bad, code)
		}
	}
	w := serve(handleFetchUserProfile(tx), newTestRequest(t, http.MethodGet, seedCallum, nil, nil))
	var p models.UserProfile
	decodeBody(t, w, &p)
	if p.AvatarURL != own {
		t.Errorf("avatar after refused updates = %q, want %q", p.AvatarURL, own)
	}

	// null and "" both remove it; leaving the field out leaves it alone.
	if code, p := patch(map[string]any{"avatar_url": nil}); code != http.StatusOK || p.AvatarURL != "" {
		t.Errorf("null avatar = %d %q", code, p.AvatarURL)
	}
	patch(map[string]any{"avatar_url": own})
	if code, p := patch(map[string]any{"first_name": "Callum"}); code != http.StatusOK || p.AvatarURL != own {
		t.Errorf("unrelated update = %d %q, want avatar kept", code, p.AvatarURL)
	}
	if code, p := patch(map[string]any{"avatar_url": ""}); code != http.StatusOK || p.AvatarURL != "" {
		t.Errorf("empty avatar = %d %q", code, p.AvatarURL)
	}
}
