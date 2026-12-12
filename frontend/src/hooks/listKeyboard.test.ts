import { describe, expect, it } from "vitest";
import { clampIndex, listKeyboardStep } from "./listKeyboard";

describe("listKeyboardStep", () => {
    it("moves down with j and the down arrow", () => {
        expect(listKeyboardStep(0, "j", 3)).toEqual({
            index: 1,
            command: null,
        });
        expect(listKeyboardStep(1, "ArrowDown", 3).index).toBe(2);
    });

    it("moves up with k and the up arrow", () => {
        expect(listKeyboardStep(2, "k", 3).index).toBe(1);
        expect(listKeyboardStep(1, "ArrowUp", 3).index).toBe(0);
    });

    it("stops at both ends instead of wrapping", () => {
        expect(listKeyboardStep(2, "j", 3).index).toBe(2);
        expect(listKeyboardStep(0, "k", 3).index).toBe(0);
    });

    it("focuses the first row from nothing, whichever way", () => {
        expect(listKeyboardStep(-1, "j", 3).index).toBe(0);
        expect(listKeyboardStep(-1, "k", 3).index).toBe(0);
    });

    it("maps a, r, e and enter to commands on the focused row", () => {
        expect(listKeyboardStep(1, "a", 3)).toEqual({
            index: 1,
            command: "approve",
        });
        expect(listKeyboardStep(1, "r", 3).command).toBe("reject");
        expect(listKeyboardStep(1, "e", 3).command).toBe("reassign");
        expect(listKeyboardStep(1, "Enter", 3).command).toBe("open");
    });

    it("ignores case", () => {
        expect(listKeyboardStep(0, "A", 2).command).toBe("approve");
        expect(listKeyboardStep(0, "J", 2).index).toBe(1);
    });

    it("does nothing with a command when no row is focused", () => {
        expect(listKeyboardStep(-1, "a", 3)).toEqual({
            index: -1,
            command: null,
        });
    });

    it("does nothing in an empty list", () => {
        expect(listKeyboardStep(0, "j", 0)).toEqual({
            index: -1,
            command: null,
        });
        expect(listKeyboardStep(0, "a", 0).command).toBeNull();
    });

    it("ignores keys it does not know", () => {
        expect(listKeyboardStep(1, "x", 3)).toEqual({
            index: 1,
            command: null,
        });
    });

    it("pulls a stale index back inside a list that got shorter", () => {
        expect(listKeyboardStep(5, "a", 2)).toEqual({
            index: 1,
            command: "approve",
        });
    });
});

describe("clampIndex", () => {
    it("keeps an index within the list", () => {
        expect(clampIndex(4, 3)).toBe(2);
        expect(clampIndex(-3, 3)).toBe(-1);
        expect(clampIndex(1, 3)).toBe(1);
    });
    it("is -1 for an empty list", () => {
        expect(clampIndex(0, 0)).toBe(-1);
    });
});
