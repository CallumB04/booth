import { api } from ".";
import { asArray } from "../util/api";
import type { UserProfile } from "./profiles";

// Models

export type OrganisationRole = "owner" | "admin" | "member";

export type Organisation = {
    id: string;
    name: string;
    logo_url: string;
    ticket_prefix: string; // e.g. ACM, the start of every ticket key
    next_ticket_number: number; // the number the next ticket will get
    created_by: string; // uuid (owner)
    role: OrganisationRole; // the signed in user's role here
    member_count: number;
    created_at: string; // ISO string
};

export type OrganisationMember = {
    user: UserProfile;
    email?: string; // may be "" or missing on an older API
    role: OrganisationRole; // owner / admin / member
    joined_at: string; // ISO string
};

export type CreateOrganisationRequest = {
    name: string;
    logo_url?: string;
};

// API Calls

// Fetches all organisations of the signed in user
export const fetchOrganisations = async () => {
    const res = await api.get<Organisation[]>("/v1/organisations");
    return asArray(res.data);
};

// Fetches all members of an organisations
export const fetchOrganisationMembers = async (org_id: string) => {
    const res = await api.get<OrganisationMember[]>(
        "/v1/organisations/" + org_id + "/members"
    );
    return asArray(res.data);
};

// Creates a new organisation with the signed in user as the owner
// Returns the new organisation
export const createOrganisation = async (body: CreateOrganisationRequest) => {
    const res = await api.post<Organisation>("/v1/organisations", body);
    return res.data;
};

// Renames an organisation, changes its logo or its ticket prefix. Owners and
// admins only. A new prefix changes how every existing key is displayed.
export const updateOrganisation = async (
    org_id: string,
    body: { name?: string; logo_url?: string; ticket_prefix?: string }
) => {
    const res = await api.patch<Organisation>(
        "/v1/organisations/" + org_id,
        body
    );
    return res.data;
};

// Changes a member's role. Owners only.
export const updateOrganisationMemberRole = async (
    org_id: string,
    user_id: string,
    role: OrganisationRole
) => {
    await api.patch("/v1/organisations/" + org_id + "/members/" + user_id, {
        role,
    });
};

// Removes a member (or yourself). Also takes them out of the org's teams.
export const removeOrganisationMember = async (
    org_id: string,
    user_id: string
) => {
    await api.delete("/v1/organisations/" + org_id + "/members/" + user_id);
};
