import { describe, expect, it } from "vitest";
import {
    asTicketKey,
    cleanTicketPrefix,
    parseCriteria,
    ticketPrefixProblem,
} from "./tickets";

describe("asTicketKey", () => {
    it("recognises a key in any case and returns it canonical", () => {
        expect(asTicketKey("acm-12")).toBe("ACM-12");
        expect(asTicketKey(" ACM-142 ")).toBe("ACM-142");
        expect(asTicketKey("q4ops-007")).toBe("Q4OPS-7");
    });

    it("ignores anything that isn't a whole key", () => {
        expect(asTicketKey("12")).toBeNull();
        expect(asTicketKey("acm")).toBeNull();
        expect(asTicketKey("acm-")).toBeNull();
        expect(asTicketKey("acm-0")).toBeNull();
        expect(asTicketKey("1ab-2")).toBeNull();
        expect(asTicketKey("toolong-2")).toBeNull();
        expect(asTicketKey("fix acm-12 please")).toBeNull();
    });
});

describe("ticket prefixes", () => {
    it("uppercases and drops what can't be in a prefix", () => {
        expect(cleanTicketPrefix("ac-m")).toBe("ACM");
        expect(cleanTicketPrefix("robotics")).toBe("ROBOT");
    });

    it("explains what is wrong, or nothing", () => {
        expect(ticketPrefixProblem("ACM")).toBe("");
        expect(ticketPrefixProblem("Q4")).toBe("");
        expect(ticketPrefixProblem("A")).not.toBe("");
        expect(ticketPrefixProblem("1AB")).not.toBe("");
    });
});

describe("parseCriteria", () => {
    it("takes one criterion per line and drops list markers and blanks", () => {
        expect(parseCriteria("- one\n\n* two\n  three  ")).toEqual([
            "one",
            "two",
            "three",
        ]);
    });
});
