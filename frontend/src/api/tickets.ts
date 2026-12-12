import { api } from ".";
import { asArray } from "../util/api";

// Models. A ticket is what booth drafts from a request and, once a human has
// approved it, sends to the team's own tracker. The spec fields are flat so the
// database row, the API payload and this type are the same shape.

export type TicketType = "bug" | "feature" | "task" | "question";

export type TicketPriority = "low" | "medium" | "high";

export type TicketStatus =
    | "draft"
    | "needs_review"
    | "approved"
    | "sent"
    | "rejected";

// Every value of the above, in display order, for building filters and pickers
export const ALL_TICKET_TYPES: TicketType[] = [
    "bug",
    "feature",
    "task",
    "question",
];

export const ALL_TICKET_PRIORITIES: TicketPriority[] = [
    "low",
    "medium",
    "high",
];

export const ALL_TICKET_STATUSES: TicketStatus[] = [
    "draft",
    "needs_review",
    "approved",
    "sent",
    "rejected",
];

export type Ticket = {
    id: string;
    organisation_id: string;
    // booth's own key: the organisation's prefix and a number that counts up
    // per organisation and is never reused. key is computed with the current
    // prefix, so it changes when the prefix does; number never changes.
    number: number;
    key: string; // e.g. ACM-142
    request_id: string;
    title: string;
    type: TicketType;
    priority: TicketPriority;
    // The spec
    problem: string;
    acceptance_criteria: string[];
    context: string;
    notes: string;
    // Routing
    assignee_id: string | null;
    team_id: string | null;
    destination_connection_id: string | null;
    // booth's own read of the draft. Null confidence means added by hand.
    confidence: number | null; // 0..1
    rationale: string;
    status: TicketStatus;
    // The destination's own key and link (Jira's ACME-375), filled in once the
    // destination answers, null until then. Not booth's key.
    external_key: string | null;
    external_url: string | null;
    // why it was rejected, when the API includes it on the ticket itself. The
    // audit trail always has it, see latestRejection.
    rejection_reason?: string | null;
    approved_by: string | null;
    sent_by: string | null;
    sent_at: string | null; // ISO string
    created_at: string; // ISO string
    updated_at: string; // ISO string
};

export type TicketEventKind =
    | "created"
    | "edited"
    | "approved"
    | "rejected"
    | "reassigned"
    | "sent";

export type TicketEvent = {
    id: string;
    ticket_id: string;
    actor_id: string | null; // null means booth did it
    kind: TicketEventKind;
    payload: Record<string, unknown>;
    created_at: string; // ISO string
};

export type TicketWithEvents = Ticket & { events: TicketEvent[] };

// Request bodies

export type CreateTicketBody = Pick<Ticket, "title"> &
    Partial<
        Pick<
            Ticket,
            | "type"
            | "priority"
            | "problem"
            | "acceptance_criteria"
            | "context"
            | "notes"
            | "assignee_id"
            | "team_id"
            | "destination_connection_id"
        >
    >;

// Two statuses can be set directly, both by owners and admins only. "draft"
// un-approves an approved ticket and restores a rejected one. "needs_review"
// puts an approved or rejected ticket back in the review queue, which is what
// undo wants when that is where it came from (409 from any other status).
export type RestorableStatus = "draft" | "needs_review";

export type UpdateTicketBody = Partial<CreateTicketBody> & {
    status?: RestorableStatus;
};

// GET /tickets query: ?status=a,b&assignee=me|uuid&request_id=&q=
// q matches the title or the key ("acm-12", or just "12")
export type TicketListFilters = {
    status?: TicketStatus | TicketStatus[];
    assignee?: "me" | string;
    request_id?: string;
    q?: string;
};

// API Calls

const base = (orgId: string) => "/v1/organisations/" + orgId + "/tickets";

// Fetches tickets across every request, most recently updated first
export const fetchTickets = async (
    orgId: string,
    filters: TicketListFilters = {}
) => {
    const status = Array.isArray(filters.status)
        ? filters.status.join(",")
        : filters.status;
    const res = await api.get<Ticket[]>(base(orgId), {
        params: {
            status: status || undefined,
            assignee: filters.assignee,
            request_id: filters.request_id,
            q: filters.q || undefined,
        },
    });
    return asArray(res.data);
};

// Fetches one ticket with its audit trail
export const fetchTicket = async (orgId: string, ticketId: string) => {
    const res = await api.get<TicketWithEvents>(base(orgId) + "/" + ticketId);
    return { ...res.data, events: asArray(res.data.events) };
};

// Fetches one ticket by its key (ACM-142, any case), with its audit trail.
// 404 when no ticket of this organisation has that key.
export const fetchTicketByKey = async (orgId: string, key: string) => {
    const res = await api.get<TicketWithEvents>(
        base(orgId) + "/by-key/" + encodeURIComponent(key)
    );
    return { ...res.data, events: asArray(res.data.events) };
};

export const updateTicket = async (
    orgId: string,
    ticketId: string,
    body: UpdateTicketBody
) => {
    const res = await api.patch<Ticket>(base(orgId) + "/" + ticketId, body);
    return res.data;
};

export const approveTicket = async (orgId: string, ticketId: string) => {
    const res = await api.post<Ticket>(
        base(orgId) + "/" + ticketId + "/approve"
    );
    return res.data;
};

export const rejectTicket = async (
    orgId: string,
    ticketId: string,
    reason?: string
) => {
    const res = await api.post<Ticket>(
        base(orgId) + "/" + ticketId + "/reject",
        reason ? { reason } : undefined
    );
    return res.data;
};

// Marks an approved ticket as sent. Needs a destination, otherwise 409.
export const sendTicket = async (orgId: string, ticketId: string) => {
    const res = await api.post<Ticket>(base(orgId) + "/" + ticketId + "/send");
    return res.data;
};
