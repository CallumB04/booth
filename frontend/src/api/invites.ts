import { api } from ".";
import { asArray } from "../util/api";
import type { Organisation } from "./organisations";

// Models. An invite is a link, not an email: booth sends nothing itself, the
// person who made the invite shares the link.

export type InviteRole = "admin" | "member";

export type OrganisationInvite = {
    id: string;
    organisation_id: string;
    email: string;
    role: InviteRole;
    token: string;
    invited_by: string | null;
    accepted_at: string | null; // ISO string
    expires_at: string; // ISO string
    created_at: string; // ISO string
};

// API Calls

const base = (orgId: string) => "/v1/organisations/" + orgId + "/invites";

// Everything not yet accepted, expired ones included so they can be revoked.
// Owners and admins only.
export const fetchInvites = async (orgId: string) => {
    const res = await api.get<OrganisationInvite[]>(base(orgId));
    return asArray(res.data);
};

// 409 if the person is already a member or already has a live invite
export const createInvite = async (
    orgId: string,
    body: { email: string; role?: InviteRole }
) => {
    const res = await api.post<OrganisationInvite>(base(orgId), body);
    return res.data;
};

export const revokeInvite = async (orgId: string, inviteId: string) => {
    await api.delete(base(orgId) + "/" + inviteId);
};

// Joins the signed in user to the organisation the token belongs to
export const acceptInvite = async (token: string) => {
    const res = await api.post<Organisation>("/v1/invites/accept", { token });
    return res.data;
};

// What an invite link is for, shown before it is accepted. `expired` and
// `accepted` say why a link can no longer be used.
export type InvitePreview = {
    organisation_name: string;
    role: InviteRole;
    email: string;
    expired: boolean;
    accepted: boolean;
    invited_by_name: string;
};

// 404 for a link booth does not recognise. An older API has no such route
// and also answers 404 or 405, so the page treats "no preview" as "unknown",
// never as proof the link is bad: accepting is what decides that.
export const fetchInvitePreview = async (token: string) => {
    const res = await api.get<InvitePreview>(
        "/v1/invites/" + encodeURIComponent(token)
    );
    return res.data;
};
