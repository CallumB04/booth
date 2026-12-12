import type { ConnectionStatus } from "../api/connections";
import type { RequestStatus } from "../api/requests";
import type {
    Ticket,
    TicketListFilters,
    TicketStatus,
    TicketType,
} from "../api/tickets";

// Tickets, requests and connections each have their own status words, but they
// are all drawn from one small visual vocabulary of five tones. This file is
// the only place a status is turned into a tone or a class name.

export type AnyStatus = TicketStatus | RequestStatus | ConnectionStatus;

export type StatusTone =
    | "neutral-open" // not started or still being worked out: hollow ring
    | "attention" // waiting on a human: amber, used for nothing else
    | "neutral-ready" // decided, nothing left to do but send: solid ink dot
    | "done" // out the door: brand dot on mint
    | "neutral-closed"; // ended without being sent: faded

const STATUS_TONES: Record<AnyStatus, StatusTone> = {
    // tickets
    draft: "neutral-open",
    needs_review: "attention", // also a request status
    approved: "neutral-ready",
    sent: "done", // also a request status
    rejected: "neutral-closed",
    // requests
    drafting: "neutral-open",
    ready: "neutral-ready",
    discarded: "neutral-closed",
    // connections
    pending: "neutral-open",
    connected: "neutral-ready",
    error: "attention",
    disconnected: "neutral-closed",
};

export const ALL_STATUS_TONES: StatusTone[] = [
    "neutral-open",
    "attention",
    "neutral-ready",
    "done",
    "neutral-closed",
];

type ToneClasses = {
    dot: string; // the 6px marker
    text: string;
    fill: string; // tag background and border
};

// Written out in full, tailwind only picks up literal class names. These read
// correctly inside surface-ink too, because the tokens are re-mapped there.
export const TONE_CLASSES: Record<StatusTone, ToneClasses> = {
    "neutral-open": {
        dot: "border-[1.5px] border-fg-muted bg-transparent",
        text: "text-fg-muted",
        fill: "border-hairline bg-transparent",
    },
    attention: {
        dot: "bg-attention",
        text: "text-attention-text",
        fill: "border-transparent bg-attention-tint",
    },
    "neutral-ready": {
        dot: "bg-fg",
        text: "text-fg",
        fill: "border-hairline bg-transparent",
    },
    done: {
        dot: "bg-brand",
        text: "text-forest-text",
        fill: "border-transparent bg-mint",
    },
    "neutral-closed": {
        dot: "bg-fg-disabled",
        text: "text-fg-disabled",
        fill: "border-hairline bg-transparent",
    },
};

export const toneOf = (status: AnyStatus): StatusTone => STATUS_TONES[status];

// "needs_review" reads as "needs review"
export const statusLabel = (status: AnyStatus): string =>
    status.replaceAll("_", " ");

export const TICKET_TYPE_LABELS: Record<TicketType, string> = {
    bug: "bug",
    feature: "feature",
    task: "task",
    question: "question",
};

// Confidence is shown as a whole percentage, the same way the approval
// threshold is set: 0.92 reads "92%"
export const formatConfidence = (confidence: number): string =>
    `${Math.round(Math.min(Math.max(confidence, 0), 1) * 100)}%`;

// -- What can be done to a ticket in its current status --

type TicketState = Pick<Ticket, "status" | "destination_connection_id">;

export const canEdit = (ticket: Pick<Ticket, "status">): boolean =>
    ticket.status === "draft" ||
    ticket.status === "needs_review" ||
    ticket.status === "approved";

export const canApprove = (ticket: Pick<Ticket, "status">): boolean =>
    ticket.status === "draft" || ticket.status === "needs_review";

export const canReject = (ticket: Pick<Ticket, "status">): boolean =>
    canEdit(ticket);

// Sending needs a human's approval and somewhere to send it
export const canSend = (ticket: TicketState): boolean =>
    ticket.status === "approved" && ticket.destination_connection_id !== null;

export const canRestore = (ticket: Pick<Ticket, "status">): boolean =>
    ticket.status === "rejected";

// Hand-written tickets carry no confidence and are never below the threshold
export const isBelowThreshold = (
    ticket: Pick<Ticket, "confidence">,
    threshold: number
): boolean => ticket.confidence !== null && ticket.confidence < threshold;

// -- Inbox tabs --

export type InboxTab = "needs_review" | "drafts" | "approved" | "rejected";

export const ALL_INBOX_TABS: InboxTab[] = [
    "needs_review",
    "drafts",
    "approved",
    "rejected",
];

// The query each inbox tab sends. "needs review" also asks for drafts, because
// a draft nobody owns is waiting on a human just the same: matchesInboxTab
// then narrows those to the unassigned ones.
export const inboxTabFilter = (tab: InboxTab): TicketListFilters => {
    switch (tab) {
        case "needs_review":
            return { status: ["needs_review", "draft"] };
        case "drafts":
            return { status: "draft" };
        case "approved":
            return { status: "approved" };
        case "rejected":
            return { status: "rejected" };
    }
};

export const matchesInboxTab = (
    ticket: Pick<Ticket, "status" | "assignee_id">,
    tab: InboxTab
): boolean => {
    switch (tab) {
        case "needs_review":
            return (
                ticket.status === "needs_review" ||
                (ticket.status === "draft" && ticket.assignee_id === null)
            );
        case "drafts":
            return ticket.status === "draft";
        case "approved":
            return ticket.status === "approved";
        case "rejected":
            return ticket.status === "rejected";
    }
};

// -- Summaries --

export type RequestProgress = {
    drafts: number; // draft and needs_review, anything not yet decided
    approved: number;
    sent: number;
    rejected: number;
};

export const requestProgress = (
    tickets: Pick<Ticket, "status">[]
): RequestProgress => {
    const progress: RequestProgress = {
        drafts: 0,
        approved: 0,
        sent: 0,
        rejected: 0,
    };

    for (const ticket of tickets) {
        if (ticket.status === "draft" || ticket.status === "needs_review") {
            progress.drafts += 1;
        } else {
            progress[ticket.status] += 1;
        }
    }

    return progress;
};

// The status a request takes from its tickets, the same rule the server
// applies after every ticket change. Used to keep a request's own tag in step
// with an optimistic ticket change; the server's answer replaces it.
export const deriveRequestStatus = (
    tickets: Pick<Ticket, "status">[],
    current: RequestStatus
): RequestStatus => {
    if (current === "discarded") return "discarded";
    if (tickets.length === 0) return "drafting";
    const has = (status: TicketStatus) =>
        tickets.some((t) => t.status === status);
    if (has("draft") || has("needs_review")) return "needs_review";
    if (has("approved")) return "ready";
    if (has("sent")) return "sent";
    return "drafting"; // every ticket was rejected
};

// One line of an ask for a list row: whitespace collapsed, cut at a word
export const requestSnippet = (rawInput: string, max = 80): string => {
    const flat = rawInput.replace(/\s+/g, " ").trim();
    if (flat.length <= max) return flat;

    const cut = flat.slice(0, max);
    const lastSpace = cut.lastIndexOf(" ");
    const head = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut;

    return head.replace(/[\s,.;:]+$/, "") + "...";
};
