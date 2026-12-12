import type { Request, RequestStatus } from "../../api/requests";

// The requests list is read by status far more than by anything else, so the
// statuses are tabs with their counts on them rather than a menu to open.

export type RequestTab = "all" | RequestStatus;

export const REQUEST_TABS: RequestTab[] = [
    "all",
    "needs_review",
    "ready",
    "drafting",
    "sent",
    "discarded",
];

export const REQUEST_TAB_LABELS: Record<RequestTab, string> = {
    all: "all",
    needs_review: "needs review",
    ready: "ready to send",
    drafting: "drafting",
    sent: "sent",
    discarded: "discarded",
};

export const isRequestTab = (value: string | null): value is RequestTab =>
    !!value && (REQUEST_TABS as string[]).includes(value);

// Does a request contain what was typed? Title and the ask itself, any case.
export const matchesSearch = (
    request: Pick<Request, "title" | "raw_input">,
    search: string
): boolean => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return (
        request.raw_input.toLowerCase().includes(needle) ||
        (request.title ?? "").toLowerCase().includes(needle)
    );
};

// How many requests sit under each tab. "all" leaves discarded ones out of
// its number: they are kept as a record, not as work.
export const countByTab = (
    requests: Pick<Request, "status">[]
): Record<RequestTab, number> => {
    const counts: Record<RequestTab, number> = {
        all: 0,
        needs_review: 0,
        ready: 0,
        drafting: 0,
        sent: 0,
        discarded: 0,
    };
    for (const request of requests) {
        counts[request.status] += 1;
        if (request.status !== "discarded") counts.all += 1;
    }
    return counts;
};

export const inTab = (
    request: Pick<Request, "status">,
    tab: RequestTab
): boolean =>
    tab === "all" ? request.status !== "discarded" : request.status === tab;
