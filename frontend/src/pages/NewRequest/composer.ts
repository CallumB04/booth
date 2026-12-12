import {
    MAX_REQUEST_INPUT_LENGTH,
    type CreateRequestBody,
    type RequestMode,
} from "../../api/requests";

// Everything the new request screen decides without touching the DOM or the
// network, so it can be tested on its own.

export type ComposerState = {
    mode: RequestMode;
    text: string; // the ask, the first chat message or the transcript
    title: string; // optional, transcript mode only
    fileName: string | null; // set when the text came from a file
};

export type ComposerAction =
    | { type: "setMode"; mode: RequestMode }
    | { type: "setText"; text: string }
    | { type: "setTitle"; title: string }
    | { type: "loadFile"; name: string; content: string }
    | { type: "removeFile" }
    | { type: "reset" };

export const EMPTY_COMPOSER: ComposerState = {
    mode: "quick",
    text: "",
    title: "",
    fileName: null,
};

// Text files booth can read in the browser today
export const ACCEPTED_EXTENSIONS = [".txt", ".md", ".vtt", ".srt", ".json"];

export const isAcceptedFile = (fileName: string): boolean =>
    ACCEPTED_EXTENSIONS.some((ext) => fileName.toLowerCase().endsWith(ext));

// Past this an ask is probably a pasted call or thread, not a sentence
export const TRANSCRIPT_HINT_LENGTH = 4000;

export const composerReducer = (
    state: ComposerState,
    action: ComposerAction
): ComposerState => {
    switch (action.type) {
        case "setMode":
            // what was typed is carried from one mode to the next
            return { ...state, mode: action.mode };
        case "setText":
            return { ...state, text: action.text };
        case "setTitle":
            return { ...state, title: action.title };
        case "loadFile":
            return { ...state, text: action.content, fileName: action.name };
        case "removeFile":
            return { ...state, text: "", fileName: null };
        case "reset":
            return { ...EMPTY_COMPOSER, mode: state.mode };
    }
};

export type InputKind = "empty" | "url" | "text";

// A single http(s) address and nothing else is a link, not an ask
export const classifyInput = (text: string): InputKind => {
    const trimmed = text.trim();
    if (!trimmed) return "empty";
    if (/\s/.test(trimmed)) return "text";
    try {
        const url = new URL(trimmed);
        return url.protocol === "http:" || url.protocol === "https:"
            ? "url"
            : "text";
    } catch {
        return "text";
    }
};

// A better mode for what has been entered, or null when the current one fits.
// Only ever a suggestion: nothing is refused for being in the wrong mode.
export const suggestMode = (
    text: string,
    hasFile: boolean,
    current: RequestMode = "quick"
): RequestMode | null => {
    if (current === "transcript") return null;
    if (hasFile || text.length > TRANSCRIPT_HINT_LENGTH) return "transcript";
    return null;
};

// Why this cannot be sent yet, or null when it can
export const submitProblem = (state: ComposerState): string | null => {
    if (!state.text.trim()) return "empty";
    if (state.text.length > MAX_REQUEST_INPUT_LENGTH) return "too long";
    if (state.title.trim().length > 200) return "title too long";
    return null;
};

export const canSubmit = (state: ComposerState): boolean =>
    submitProblem(state) === null;

export const toCreateBody = (state: ComposerState): CreateRequestBody => {
    const title = state.mode === "transcript" ? state.title.trim() : "";
    const fallback =
        state.mode === "transcript" && state.fileName ? state.fileName : "";
    return {
        mode: state.mode,
        raw_input: state.text.trim(),
        ...(title || fallback ? { title: title || fallback } : {}),
    };
};

// "1 word", "214 words": how much has been written, for the draft line
export const wordCount = (text: string): number => {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
};

export const wordCountLabel = (text: string): string => {
    const count = wordCount(text);
    return `${count.toLocaleString("en-GB")} ${count === 1 ? "word" : "words"}`;
};

// The limit is only worth showing once it is close
export const nearLimit = (text: string): boolean =>
    text.length > MAX_REQUEST_INPUT_LENGTH * 0.8;

// -- Keeping a half-written ask across reloads --

export const DRAFT_STORAGE_KEY = "booth:composerDraft";

// Reads a stored draft, ignoring anything that is not the expected shape
export const parseStoredDraft = (raw: string | null): ComposerState | null => {
    if (!raw) return null;
    try {
        const value = JSON.parse(raw) as Partial<ComposerState> | null;
        if (!value || typeof value !== "object") return null;
        const mode: RequestMode =
            value.mode === "chat" || value.mode === "transcript"
                ? value.mode
                : "quick";
        return {
            mode,
            text: typeof value.text === "string" ? value.text : "",
            title: typeof value.title === "string" ? value.title : "",
            fileName:
                typeof value.fileName === "string" ? value.fileName : null,
        };
    } catch {
        return null;
    }
};
