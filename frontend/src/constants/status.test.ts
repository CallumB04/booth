import { describe, expect, it } from "vitest";
import {
    ALL_STATUS_TONES,
    canApprove,
    canEdit,
    canReject,
    canRestore,
    canSend,
    formatConfidence,
    inboxTabFilter,
    isBelowThreshold,
    matchesInboxTab,
    requestProgress,
    requestSnippet,
    statusLabel,
    toneOf,
    TONE_CLASSES,
    type AnyStatus,
    deriveRequestStatus,
} from "./status";
import { ALL_TICKET_STATUSES } from "../api/tickets";
import { ALL_REQUEST_STATUSES } from "../api/requests";

describe("toneOf", () => {
    it("maps every ticket status", () => {
        expect(toneOf("draft")).toBe("neutral-open");
        expect(toneOf("needs_review")).toBe("attention");
        expect(toneOf("approved")).toBe("neutral-ready");
        expect(toneOf("sent")).toBe("done");
        expect(toneOf("rejected")).toBe("neutral-closed");
    });

    it("maps request and connection statuses onto the same tones", () => {
        expect(toneOf("drafting")).toBe("neutral-open");
        expect(toneOf("ready")).toBe("neutral-ready");
        expect(toneOf("discarded")).toBe("neutral-closed");
        expect(toneOf("pending")).toBe("neutral-open");
        expect(toneOf("connected")).toBe("neutral-ready");
        expect(toneOf("error")).toBe("attention");
        expect(toneOf("disconnected")).toBe("neutral-closed");
    });

    it("keeps amber for the two statuses that wait on a human", () => {
        const all: AnyStatus[] = [
            ...ALL_TICKET_STATUSES,
            ...ALL_REQUEST_STATUSES,
            "pending",
            "connected",
            "error",
            "disconnected",
        ];
        const amber = new Set(all.filter((s) => toneOf(s) === "attention"));
        expect([...amber].sort()).toEqual(["error", "needs_review"]);
    });

    it("has classes for every tone", () => {
        for (const tone of ALL_STATUS_TONES) {
            expect(TONE_CLASSES[tone].dot).toBeTruthy();
            expect(TONE_CLASSES[tone].text).toBeTruthy();
            expect(TONE_CLASSES[tone].fill).toBeTruthy();
        }
    });
});

describe("statusLabel", () => {
    it("replaces underscores with spaces", () => {
        expect(statusLabel("needs_review")).toBe("needs review");
        expect(statusLabel("sent")).toBe("sent");
    });
});

describe("formatConfidence", () => {
    it("shows a whole percentage and clamps to 0..1", () => {
        expect(formatConfidence(0.9)).toBe("90%");
        expect(formatConfidence(0.555)).toBe("56%");
        expect(formatConfidence(0.55)).toBe("55%");
        expect(formatConfidence(1.4)).toBe("100%");
        expect(formatConfidence(-1)).toBe("0%");
    });
});

describe("ticket actions", () => {
    it("canSend needs approval and a destination", () => {
        expect(
            canSend({ status: "approved", destination_connection_id: "c1" })
        ).toBe(true);
        expect(
            canSend({ status: "approved", destination_connection_id: null })
        ).toBe(false);
        expect(
            canSend({ status: "draft", destination_connection_id: "c1" })
        ).toBe(false);
        expect(
            canSend({ status: "sent", destination_connection_id: "c1" })
        ).toBe(false);
    });

    it("canApprove covers undecided tickets only", () => {
        expect(canApprove({ status: "draft" })).toBe(true);
        expect(canApprove({ status: "needs_review" })).toBe(true);
        expect(canApprove({ status: "approved" })).toBe(false);
        expect(canApprove({ status: "sent" })).toBe(false);
        expect(canApprove({ status: "rejected" })).toBe(false);
    });

    it("canEdit and canReject stop once a ticket is sent or rejected", () => {
        expect(canEdit({ status: "approved" })).toBe(true);
        expect(canReject({ status: "approved" })).toBe(true);
        expect(canEdit({ status: "sent" })).toBe(false);
        expect(canReject({ status: "rejected" })).toBe(false);
    });

    it("canRestore is for rejected tickets", () => {
        expect(canRestore({ status: "rejected" })).toBe(true);
        expect(canRestore({ status: "draft" })).toBe(false);
    });

    it("isBelowThreshold ignores hand-written tickets", () => {
        expect(isBelowThreshold({ confidence: 0.55 }, 0.75)).toBe(true);
        expect(isBelowThreshold({ confidence: 0.75 }, 0.75)).toBe(false);
        expect(isBelowThreshold({ confidence: null }, 0.75)).toBe(false);
    });
});

describe("inbox tabs", () => {
    it("needs review asks for drafts too", () => {
        expect(inboxTabFilter("needs_review")).toEqual({
            status: ["needs_review", "draft"],
        });
        expect(inboxTabFilter("drafts")).toEqual({ status: "draft" });
        expect(inboxTabFilter("approved")).toEqual({ status: "approved" });
        expect(inboxTabFilter("rejected")).toEqual({ status: "rejected" });
    });

    it("needs review includes unassigned drafts but not assigned ones", () => {
        expect(
            matchesInboxTab(
                { status: "needs_review", assignee_id: "u1" },
                "needs_review"
            )
        ).toBe(true);
        expect(
            matchesInboxTab(
                { status: "draft", assignee_id: null },
                "needs_review"
            )
        ).toBe(true);
        expect(
            matchesInboxTab(
                { status: "draft", assignee_id: "u1" },
                "needs_review"
            )
        ).toBe(false);
        expect(
            matchesInboxTab({ status: "draft", assignee_id: "u1" }, "drafts")
        ).toBe(true);
    });
});

describe("requestProgress", () => {
    it("counts undecided tickets together", () => {
        expect(
            requestProgress([
                { status: "draft" },
                { status: "needs_review" },
                { status: "approved" },
                { status: "sent" },
                { status: "sent" },
                { status: "rejected" },
            ])
        ).toEqual({ drafts: 2, approved: 1, sent: 2, rejected: 1 });
    });

    it("is all zero for no tickets", () => {
        expect(requestProgress([])).toEqual({
            drafts: 0,
            approved: 0,
            sent: 0,
            rejected: 0,
        });
    });
});

describe("requestSnippet", () => {
    it("leaves short input alone and collapses whitespace", () => {
        expect(requestSnippet("  the export\n is   slow ")).toBe(
            "the export is slow"
        );
    });

    it("cuts long input at a word", () => {
        const snippet = requestSnippet(
            "the dashboard is broken on mobile and the export is slow with big datasets",
            40
        );
        expect(snippet).toBe("the dashboard is broken on mobile and...");
        expect(snippet.length).toBeLessThanOrEqual(43);
    });

    it("cuts mid-word when there is no space to cut at", () => {
        expect(requestSnippet("a".repeat(100), 10)).toBe("aaaaaaaaaa...");
    });
});

describe("deriveRequestStatus", () => {
    const of = (...statuses: string[]) =>
        statuses.map((status) => ({ status })) as Parameters<
            typeof deriveRequestStatus
        >[0];

    it("is drafting with no tickets", () => {
        expect(deriveRequestStatus([], "needs_review")).toBe("drafting");
    });
    it("needs review while anything is undecided", () => {
        expect(deriveRequestStatus(of("approved", "draft"), "ready")).toBe(
            "needs_review"
        );
        expect(deriveRequestStatus(of("sent", "needs_review"), "sent")).toBe(
            "needs_review"
        );
    });
    it("is ready once everything is decided and something is approved", () => {
        expect(
            deriveRequestStatus(of("approved", "rejected", "sent"), "sent")
        ).toBe("ready");
    });
    it("is sent when what was not rejected has all gone", () => {
        expect(deriveRequestStatus(of("sent", "rejected"), "ready")).toBe(
            "sent"
        );
    });
    it("goes back to drafting when every ticket was rejected", () => {
        expect(deriveRequestStatus(of("rejected", "rejected"), "ready")).toBe(
            "drafting"
        );
    });
    it("never brings a discarded request back", () => {
        expect(deriveRequestStatus(of("approved"), "discarded")).toBe(
            "discarded"
        );
    });
});
