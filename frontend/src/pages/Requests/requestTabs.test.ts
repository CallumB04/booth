import { describe, expect, it } from "vitest";
import type { RequestStatus } from "../../api/requests";
import { countByTab, inTab, isRequestTab, matchesSearch } from "./requestTabs";

const of = (...statuses: RequestStatus[]) =>
    statuses.map((status) => ({ status }));

describe("countByTab", () => {
    it("counts each status and leaves discarded out of all", () => {
        const counts = countByTab(
            of("needs_review", "needs_review", "ready", "sent", "discarded")
        );
        expect(counts.needs_review).toBe(2);
        expect(counts.ready).toBe(1);
        expect(counts.sent).toBe(1);
        expect(counts.drafting).toBe(0);
        expect(counts.discarded).toBe(1);
        expect(counts.all).toBe(4);
    });
});

describe("inTab", () => {
    it("shows everything but discarded under all", () => {
        expect(inTab({ status: "sent" }, "all")).toBe(true);
        expect(inTab({ status: "discarded" }, "all")).toBe(false);
    });
    it("shows only its own status under a status tab", () => {
        expect(inTab({ status: "ready" }, "ready")).toBe(true);
        expect(inTab({ status: "sent" }, "ready")).toBe(false);
        expect(inTab({ status: "discarded" }, "discarded")).toBe(true);
    });
});

describe("isRequestTab", () => {
    it("accepts the tabs and nothing else", () => {
        expect(isRequestTab("all")).toBe(true);
        expect(isRequestTab("needs_review")).toBe(true);
        expect(isRequestTab("approved")).toBe(false);
        expect(isRequestTab(null)).toBe(false);
    });
});

describe("matchesSearch", () => {
    const request = { title: "CSV export", raw_input: "the Export is broken" };
    it("matches the title or the ask, whatever the case", () => {
        expect(matchesSearch(request, "csv")).toBe(true);
        expect(matchesSearch(request, "  BROKEN ")).toBe(true);
        expect(matchesSearch(request, "invoice")).toBe(false);
    });
    it("matches everything when nothing is typed", () => {
        expect(matchesSearch(request, "  ")).toBe(true);
        expect(matchesSearch({ title: null, raw_input: "x" }, "")).toBe(true);
    });
});
