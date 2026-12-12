import { describe, expect, it } from "vitest";
import {
    MAX_REJECT_REASON_LENGTH,
    cleanReason,
    latestRejection,
} from "./rejectReasons";

describe("cleanReason", () => {
    it("sends nothing for an empty or blank reason", () => {
        expect(cleanReason("")).toBeUndefined();
        expect(cleanReason("  \n ")).toBeUndefined();
    });
    it("trims what was typed", () => {
        expect(cleanReason("  duplicate ")).toBe("duplicate");
    });
    it("stays inside the backend's limit", () => {
        expect(cleanReason("a".repeat(1500))).toHaveLength(
            MAX_REJECT_REASON_LENGTH
        );
    });
});

describe("latestRejection", () => {
    const event = (
        kind: string,
        created_at: string,
        payload: Record<string, unknown> = {}
    ) => ({ kind, actor_id: "u1", payload, created_at });

    it("is null when the ticket was never rejected", () => {
        expect(latestRejection([event("created", "2026-11-01")])).toBeNull();
    });
    it("takes the most recent rejection, whatever order events arrive in", () => {
        const found = latestRejection([
            event("rejected", "2026-11-03", { reason: "not needed" }),
            event("rejected", "2026-11-01", { reason: "duplicate" }),
            event("edited", "2026-11-04"),
        ]);
        expect(found?.reason).toBe("not needed");
        expect(found?.at).toBe("2026-11-03");
    });
    it("reports a rejection with no reason as an empty reason", () => {
        expect(latestRejection([event("rejected", "2026-11-01")])?.reason).toBe(
            ""
        );
        expect(
            latestRejection([event("rejected", "2026-11-01", { reason: 4 })])
                ?.reason
        ).toBe("");
    });
});
