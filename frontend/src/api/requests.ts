import { api } from ".";
import { asArray } from "../util/api";
import type { CreateTicketBody, Ticket } from "./tickets";

// Models. A request is the ask as the person made it, before booth turns it
// into tickets.

export type RequestSource = "web" | "slack" | "teams" | "cli" | "api";
export type RequestMode = "quick" | "chat" | "transcript";
export type RequestStatus =
    | "drafting"
    | "needs_review"
    | "ready"
    | "sent"
    | "discarded";

export const ALL_REQUEST_MODES: RequestMode[] = ["quick", "chat", "transcript"];
export const ALL_REQUEST_STATUSES: RequestStatus[] = [
    "drafting",
    "needs_review",
    "ready",
    "sent",
    "discarded",
];

// The backend's hard limit on raw_input and on a message
export const MAX_REQUEST_INPUT_LENGTH = 100000;

// The person who asked, as much of their profile as a row needs
export type RequestRequester = {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string;
};

export type Request = {
    id: string;
    organisation_id: string;
    requester_id: string | null; // null if the user was deleted
    source: RequestSource;
    mode: RequestMode;
    raw_input: string;
    title: string | null;
    status: RequestStatus;
    requester: RequestRequester | null;
    ticket_count: number;
    created_at: string; // ISO string
    updated_at: string; // ISO string
};

export type RequestMessageRole = "user" | "booth" | "system";

export type RequestMessage = {
    id: string;
    request_id: string;
    role: RequestMessageRole;
    content: string;
    created_at: string; // ISO string
};

export type RequestDetail = Request & {
    messages: RequestMessage[];
    tickets: Ticket[];
};

// Request bodies

export type CreateRequestBody = {
    mode: RequestMode;
    raw_input: string;
    title?: string;
    source?: RequestSource; // the backend defaults this to "web"
};

export type UpdateRequestBody = {
    title?: string | null; // null or "" clears it
    status?: "discarded";
};

// GET /requests query: ?status=a,b&mine=1&q=text
export type RequestListFilters = {
    status?: RequestStatus;
    mine?: boolean;
    q?: string; // matches title and raw_input; an older API ignores it
};

// API Calls

const base = (orgId: string) => "/v1/organisations/" + orgId + "/requests";

// Fetches the organisation's requests, newest first (the backend caps at 200)
export const fetchRequests = async (
    orgId: string,
    filters: RequestListFilters = {}
) => {
    const res = await api.get<Request[]>(base(orgId), {
        params: {
            status: filters.status,
            mine: filters.mine ? "1" : undefined,
            q: filters.q?.trim() || undefined,
        },
    });
    return asArray(res.data);
};

// Fetches one request with its thread and its tickets
export const fetchRequest = async (orgId: string, requestId: string) => {
    const res = await api.get<RequestDetail>(base(orgId) + "/" + requestId);
    return {
        ...res.data,
        messages: asArray(res.data.messages),
        tickets: asArray(res.data.tickets),
    };
};

export const createRequest = async (orgId: string, body: CreateRequestBody) => {
    const res = await api.post<Request>(base(orgId), body);
    return res.data;
};

export const updateRequest = async (
    orgId: string,
    requestId: string,
    body: UpdateRequestBody
) => {
    const res = await api.patch<Request>(base(orgId) + "/" + requestId, body);
    return res.data;
};

// Adds a message from the signed in user to the request's thread
export const postRequestMessage = async (
    orgId: string,
    requestId: string,
    content: string
) => {
    const res = await api.post<RequestMessage>(
        base(orgId) + "/" + requestId + "/messages",
        { content }
    );
    return res.data;
};

// Asks booth to draft tickets. The backend answers 202 {"status":"queued"}.
export const requestDraft = async (orgId: string, requestId: string) => {
    await api.post(base(orgId) + "/" + requestId + "/draft");
};

// Adds a ticket written by hand to a request
export const createTicket = async (
    orgId: string,
    requestId: string,
    body: CreateTicketBody
) => {
    const res = await api.post<Ticket>(
        base(orgId) + "/" + requestId + "/tickets",
        body
    );
    return res.data;
};
