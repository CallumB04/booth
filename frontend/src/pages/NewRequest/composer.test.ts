import { describe, expect, it } from "vitest";
import {
    EMPTY_COMPOSER,
    canSubmit,
    classifyInput,
    composerReducer,
    isAcceptedFile,
    nearLimit,
    wordCount,
    wordCountLabel,
    parseStoredDraft,
    submitProblem,
    suggestMode,
    toCreateBody,
    type ComposerState,
} from "./composer";

describe("classifyInput", () => {
    it("treats nothing and whitespace as empty", () => {
        expect(classifyInput("")).toBe("empty");
        expect(classifyInput("  \n\t ")).toBe("empty");
    });
    it("recognises a lone http or https address as a url", () => {
        expect(classifyInput("https://example.com/notes/42")).toBe("url");
        expect(classifyInput("  http://example.com  ")).toBe("url");
    });
    it("treats a sentence containing a link as text", () => {
        expect(classifyInput("see https://example.com for details")).toBe(
            "text"
        );
    });
    it("treats other schemes and plain words as text", () => {
        expect(classifyInput("mailto:someone@example.com")).toBe("text");
        expect(classifyInput("dashboard")).toBe("text");
    });
});

describe("suggestMode", () => {
    it("suggests transcript when a file was dropped", () => {
        expect(suggestMode("short", true)).toBe("transcript");
    });
    it("suggests transcript for very long text", () => {
        expect(suggestMode("a".repeat(4001), false)).toBe("transcript");
    });
    it("suggests nothing for a short ask", () => {
        expect(suggestMode("the export is slow", false)).toBeNull();
        expect(suggestMode("a".repeat(4000), false)).toBeNull();
    });
    it("suggests nothing when already in transcript mode", () => {
        expect(suggestMode("a".repeat(9000), true, "transcript")).toBeNull();
    });
});

describe("composerReducer", () => {
    const typed: ComposerState = {
        ...EMPTY_COMPOSER,
        text: "the export is slow",
    };

    it("keeps the text when the mode changes", () => {
        const next = composerReducer(typed, { type: "setMode", mode: "chat" });
        expect(next.mode).toBe("chat");
        expect(next.text).toBe("the export is slow");
    });
    it("loads a file as the text and remembers its name", () => {
        const next = composerReducer(typed, {
            type: "loadFile",
            name: "call.vtt",
            content: "WEBVTT",
        });
        expect(next).toMatchObject({ text: "WEBVTT", fileName: "call.vtt" });
    });
    it("clears the text when the file is removed", () => {
        const loaded = composerReducer(typed, {
            type: "loadFile",
            name: "call.vtt",
            content: "WEBVTT",
        });
        expect(composerReducer(loaded, { type: "removeFile" })).toMatchObject({
            text: "",
            fileName: null,
        });
    });
    it("resets everything but the mode", () => {
        const state: ComposerState = {
            mode: "transcript",
            text: "x",
            title: "y",
            fileName: "z.txt",
        };
        expect(composerReducer(state, { type: "reset" })).toEqual({
            ...EMPTY_COMPOSER,
            mode: "transcript",
        });
    });
});

describe("canSubmit", () => {
    it("refuses empty and whitespace-only text", () => {
        expect(canSubmit(EMPTY_COMPOSER)).toBe(false);
        expect(canSubmit({ ...EMPTY_COMPOSER, text: "   " })).toBe(false);
    });
    it("accepts any real text", () => {
        expect(canSubmit({ ...EMPTY_COMPOSER, text: "fix it" })).toBe(true);
    });
    it("refuses text over the backend limit and says why", () => {
        const state = { ...EMPTY_COMPOSER, text: "a".repeat(100001) };
        expect(canSubmit(state)).toBe(false);
        expect(submitProblem(state)).toBe("too long");
    });
});

describe("toCreateBody", () => {
    it("sends mode and trimmed text for a quick ask", () => {
        expect(toCreateBody({ ...EMPTY_COMPOSER, text: "  fix it  " })).toEqual(
            {
                mode: "quick",
                raw_input: "fix it",
            }
        );
    });
    it("only sends a title in transcript mode", () => {
        const state: ComposerState = {
            mode: "quick",
            text: "fix it",
            title: "ignored",
            fileName: null,
        };
        expect(toCreateBody(state).title).toBeUndefined();
        expect(toCreateBody({ ...state, mode: "transcript" }).title).toBe(
            "ignored"
        );
    });
    it("falls back to the file name as a transcript's title", () => {
        expect(
            toCreateBody({
                mode: "transcript",
                text: "WEBVTT",
                title: "",
                fileName: "call.vtt",
            }).title
        ).toBe("call.vtt");
    });
});

describe("isAcceptedFile", () => {
    it("accepts the text formats, whatever the case", () => {
        expect(isAcceptedFile("notes.md")).toBe(true);
        expect(isAcceptedFile("CALL.VTT")).toBe(true);
    });
    it("refuses anything else", () => {
        expect(isAcceptedFile("deck.pdf")).toBe(false);
    });
});

describe("parseStoredDraft", () => {
    it("returns null for nothing or for junk", () => {
        expect(parseStoredDraft(null)).toBeNull();
        expect(parseStoredDraft("{not json")).toBeNull();
        expect(parseStoredDraft("42")).toBeNull();
    });
    it("repairs a partial draft", () => {
        expect(parseStoredDraft('{"mode":"nope","text":"hi"}')).toEqual({
            mode: "quick",
            text: "hi",
            title: "",
            fileName: null,
        });
    });
});

describe("wordCount", () => {
    it("counts words across any whitespace", () => {
        expect(wordCount("")).toBe(0);
        expect(wordCount("   \n ")).toBe(0);
        expect(wordCount("one")).toBe(1);
        expect(wordCount(" the  export\nis broken ")).toBe(4);
    });
    it("reads as a phrase", () => {
        expect(wordCountLabel("one")).toBe("1 word");
        expect(wordCountLabel("one two")).toBe("2 words");
        expect(wordCountLabel("")).toBe("0 words");
    });
});

describe("nearLimit", () => {
    it("is quiet until the text is most of the way to the limit", () => {
        expect(nearLimit("a".repeat(1000))).toBe(false);
        expect(nearLimit("a".repeat(80001))).toBe(true);
    });
});
