import { describe, expect, it } from "vitest";
import { computeSetupProgress, type SetupInput } from "./setupChecklist";

const empty: SetupInput = {
    connections: [],
    memberCount: 1,
    inviteCount: 0,
    knowledgeCount: 0,
    requestCount: 0,
};

describe("computeSetupProgress", () => {
    it("starts at nothing done, with the destination first", () => {
        const progress = computeSetupProgress(empty);
        expect(progress.done).toBe(0);
        expect(progress.total).toBe(4);
        expect(progress.complete).toBe(false);
        expect(progress.next?.key).toBe("destination");
    });

    it("counts a connected or pending destination, not other roles or states", () => {
        const done = (connections: SetupInput["connections"]) =>
            computeSetupProgress({ ...empty, connections }).items[0].done;

        expect(done([{ role: "destination", status: "connected" }])).toBe(true);
        expect(done([{ role: "destination", status: "pending" }])).toBe(true);
        expect(done([{ role: "destination", status: "error" }])).toBe(false);
        expect(done([{ role: "destination", status: "disconnected" }])).toBe(
            false
        );
        expect(done([{ role: "chat", status: "connected" }])).toBe(false);
    });

    it("counts an invite as done with a second member or an open invite", () => {
        const invite = (input: Partial<SetupInput>) =>
            computeSetupProgress({ ...empty, ...input }).items[1].done;

        expect(invite({})).toBe(false);
        expect(invite({ memberCount: 2 })).toBe(true);
        expect(invite({ inviteCount: 1 })).toBe(true);
    });

    it("needs three things taught", () => {
        const teach = (knowledgeCount: number) =>
            computeSetupProgress({ ...empty, knowledgeCount }).items[2].done;

        expect(teach(2)).toBe(false);
        expect(teach(3)).toBe(true);
    });

    it("points at the first thing still to do", () => {
        const progress = computeSetupProgress({
            ...empty,
            connections: [{ role: "destination", status: "connected" }],
            memberCount: 3,
        });
        expect(progress.done).toBe(2);
        expect(progress.next?.key).toBe("teach");
    });

    it("is complete at four of four, with nothing next", () => {
        const progress = computeSetupProgress({
            connections: [{ role: "destination", status: "connected" }],
            memberCount: 2,
            inviteCount: 0,
            knowledgeCount: 5,
            requestCount: 1,
        });
        expect(progress.complete).toBe(true);
        expect(progress.next).toBeUndefined();
    });
});
