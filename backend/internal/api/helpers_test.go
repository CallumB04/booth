package api

import (
	"encoding/json"
	"testing"
)

func TestBuildUpdate(t *testing.T) {
	sets := &updateSet{}
	sets.add("title", "hello")
	sets.addRaw("sent_at = now()")
	sets.add("priority", "high")

	query, args := buildUpdate("public.tickets", sets, "id = $1 AND organisation_id = $2", "ticket", "org")

	wantQuery := "UPDATE public.tickets SET title = $3, sent_at = now(), priority = $4 WHERE id = $1 AND organisation_id = $2"
	if query != wantQuery {
		t.Errorf("query = %q, want %q", query, wantQuery)
	}
	wantArgs := []any{"ticket", "org", "hello", "high"}
	if len(args) != len(wantArgs) {
		t.Fatalf("args = %v, want %v", args, wantArgs)
	}
	for i := range wantArgs {
		if args[i] != wantArgs[i] {
			t.Errorf("args[%d] = %v, want %v", i, args[i], wantArgs[i])
		}
	}
}

func TestOptional_DistinguishesAbsentNullAndValue(t *testing.T) {
	type body struct {
		AssigneeID optional[string] `json:"assignee_id"`
	}

	var absent, null, value body
	if err := json.Unmarshal([]byte(`{}`), &absent); err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal([]byte(`{"assignee_id": null}`), &null); err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal([]byte(`{"assignee_id": "abc"}`), &value); err != nil {
		t.Fatal(err)
	}

	if absent.AssigneeID.Set {
		t.Error("absent field reported as set")
	}
	if !null.AssigneeID.Set || null.AssigneeID.Value != nil {
		t.Errorf("null field = %+v, want set with nil value", null.AssigneeID)
	}
	if !value.AssigneeID.Set || value.AssigneeID.Value == nil || *value.AssigneeID.Value != "abc" {
		t.Errorf("value field = %+v, want set with abc", value.AssigneeID)
	}
}

func TestIsUUID(t *testing.T) {
	valid := []string{"00000000-0000-4000-8000-000000000001", "A1B2C3D4-0000-4000-8000-00000000000f"}
	invalid := []string{"", "me", "00000000-0000-4000-8000-00000000000", "00000000000040008000000000000001", "'; drop table tickets; --"}

	for _, s := range valid {
		if !isUUID(s) {
			t.Errorf("isUUID(%q) = false, want true", s)
		}
	}
	for _, s := range invalid {
		if isUUID(s) {
			t.Errorf("isUUID(%q) = true, want false", s)
		}
	}
}

func TestStripConfigSecrets(t *testing.T) {
	got := stripConfigSecrets(json.RawMessage(`{"site":"acme.atlassian.net","project_key":"ACME","access_token":"x","client_secret":"y","api_key":"z"}`))

	var obj map[string]string
	if err := json.Unmarshal(got, &obj); err != nil {
		t.Fatal(err)
	}
	if len(obj) != 2 || obj["site"] != "acme.atlassian.net" || obj["project_key"] != "ACME" {
		t.Errorf("stripped config = %v, want only site and project_key", obj)
	}

	// Anything that isn't an object becomes an empty object.
	if got := string(stripConfigSecrets(json.RawMessage(`[1,2]`))); got != "{}" {
		t.Errorf("non-object config = %s, want {}", got)
	}
}
