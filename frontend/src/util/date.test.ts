import { describe, expect, it } from "vitest";
import { getDaysAgoFromISO, relativeTime } from "./date";

describe("getDaysAgoFromISO", () => {
    it("returns today if iso string within 24 hours", () => {
        // Setup test
        const now = new Date();
        const input = new Date(now.getTime() - 80000000); // 8000000 is less than 24 hours in milliseconds
        const expected = "today";

        // Execute test
        const actual = getDaysAgoFromISO(input.toISOString());
        expect(expected).toBe(actual);
    });
    it("returns yesterday if iso string between 24-48 hours", () => {
        // Setup test
        const now = new Date();
        const input = new Date(now.getTime() - 160000000); // 16000000 is between 24-48 hours in milliseconds
        const expected = "yesterday";

        // Execute test
        const actual = getDaysAgoFromISO(input.toISOString());
        expect(expected).toBe(actual);
    });
    it("returns 2 days ago if iso string between 48-72 hours", () => {
        // Setup test
        const now = new Date();
        const input = new Date(now.getTime() - 240000000); // 24000000 is between 48-72 hours in milliseconds
        const expected = "2d ago";

        // Execute test
        const actual = getDaysAgoFromISO(input.toISOString());
        expect(expected).toBe(actual);
    });
    it("returns 4 days ago if iso string between 48-72 hours", () => {
        // Setup test
        const now = new Date();
        const input = new Date(now.getTime() - 400000000); // 48000000 is between 4-5 days in milliseconds
        const expected = "4d ago";

        // Execute test
        const actual = getDaysAgoFromISO(input.toISOString());
        expect(expected).toBe(actual);
    });
});

describe("relativeTime", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

    it("says just now under a minute", () => {
        expect(relativeTime(ago(20_000), now)).toBe("just now");
    });
    it("counts minutes, hours and days", () => {
        expect(relativeTime(ago(5 * 60_000), now)).toBe("5m ago");
        expect(relativeTime(ago(3 * 3_600_000), now)).toBe("3h ago");
        expect(relativeTime(ago(26 * 3_600_000), now)).toBe("yesterday");
        expect(relativeTime(ago(4 * 86_400_000), now)).toBe("4d ago");
    });
    it("returns nothing for a date it cannot read", () => {
        expect(relativeTime("not a date", now)).toBe("");
    });
});
