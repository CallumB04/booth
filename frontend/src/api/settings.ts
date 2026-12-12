import { api } from ".";

// Models. How booth behaves for one organisation.

export type AgentTone = "neutral" | "concise" | "friendly" | "formal";

export const ALL_AGENT_TONES: AgentTone[] = [
    "neutral",
    "concise",
    "friendly",
    "formal",
];

export type OrganisationSettings = {
    organisation_id: string;
    approval_threshold: number; // 0..1, drafts below this wait for a person
    auto_send: boolean;
    tone: AgentTone;
    ticket_template: string;
    default_destination_connection_id: string | null;
    onboarding_dismissed_at: string | null; // ISO string
    created_at: string; // ISO string
    updated_at: string; // ISO string
};

export type UpdateSettingsBody = {
    approval_threshold?: number;
    auto_send?: boolean;
    tone?: AgentTone;
    ticket_template?: string;
    default_destination_connection_id?: string | null; // null clears it
    onboarding_dismissed?: boolean; // true stamps the time, false clears it
};

// API Calls

const url = (orgId: string) => "/v1/organisations/" + orgId + "/settings";

export const fetchOrganisationSettings = async (orgId: string) => {
    const res = await api.get<OrganisationSettings>(url(orgId));
    return res.data;
};

// Owners and admins only
export const updateOrganisationSettings = async (
    orgId: string,
    body: UpdateSettingsBody
) => {
    const res = await api.patch<OrganisationSettings>(url(orgId), body);
    return res.data;
};
