import { api } from ".";
import { asArray } from "../util/api";
import type { ConnectionProvider } from "./connections";
import type { TicketPriority, TicketType } from "./tickets";

// Models. Knowledge is what an organisation has taught booth: its words, its
// people, its routing rules and the documents worth reading.

export type KnowledgeKind = "term" | "person" | "rule" | "source";

export const ALL_KNOWLEDGE_KINDS: KnowledgeKind[] = [
    "term",
    "person",
    "rule",
    "source",
];

// Kind-specific fields, every key optional. Unknown keys are kept as they are.
export type KnowledgeMetadata = {
    aliases?: string[]; // term: other words for the same thing
    user_id?: string; // person: the member this entry describes
    team_id?: string; // person: their team. rule: the team it routes to
    handles?: { slack?: string; github?: string }; // person
    type?: TicketType; // rule: the ticket type it applies to or forces
    priority?: TicketPriority; // rule: the priority it forces
    url?: string; // source
    provider?: ConnectionProvider; // source: imported through a connection
};

export type KnowledgeEntry = {
    id: string;
    organisation_id: string;
    kind: KnowledgeKind;
    title: string;
    body: string;
    metadata: KnowledgeMetadata;
    created_by: string | null;
    created_at: string; // ISO string
    updated_at: string; // ISO string
};

export type CreateKnowledgeBody = {
    kind: KnowledgeKind;
    title: string;
    body: string;
    metadata?: KnowledgeMetadata;
};

// The kind of an entry cannot be changed. `metadata` replaces the whole object.
export type UpdateKnowledgeBody = Partial<Omit<CreateKnowledgeBody, "kind">>;

// API Calls

const base = (orgId: string) => "/v1/organisations/" + orgId + "/knowledge";

// Fetches entries, most recently updated first. Both filters are optional.
export const fetchKnowledge = async (
    orgId: string,
    filters: { kind?: KnowledgeKind; q?: string } = {}
) => {
    const res = await api.get<KnowledgeEntry[]>(base(orgId), {
        params: { kind: filters.kind, q: filters.q || undefined },
    });
    return asArray(res.data).map((entry) => ({
        ...entry,
        metadata: entry.metadata ?? {},
    }));
};

export const createKnowledge = async (
    orgId: string,
    body: CreateKnowledgeBody
) => {
    const res = await api.post<KnowledgeEntry>(base(orgId), body);
    return res.data;
};

// The creator, owners and admins can edit or delete an entry
export const updateKnowledge = async (
    orgId: string,
    entryId: string,
    body: UpdateKnowledgeBody
) => {
    const res = await api.patch<KnowledgeEntry>(
        base(orgId) + "/" + entryId,
        body
    );
    return res.data;
};

export const deleteKnowledge = async (orgId: string, entryId: string) => {
    await api.delete(base(orgId) + "/" + entryId);
};
