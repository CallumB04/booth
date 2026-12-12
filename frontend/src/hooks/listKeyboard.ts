// The keyboard model for a triage list, kept apart from React so it can be
// tested: given where the focus is and which key was pressed, where does the
// focus go and what, if anything, should happen to the focused row.

export type ListCommand = "open" | "approve" | "reject" | "reassign";

export type ListKeyResult = {
    index: number; // -1 means no row is focused
    command: ListCommand | null;
};

const COMMANDS: Record<string, ListCommand> = {
    enter: "open",
    a: "approve",
    r: "reject",
    e: "reassign",
};

// Keys this list answers to, lowercased
export const LIST_KEYS = [
    "j",
    "k",
    "arrowdown",
    "arrowup",
    ...Object.keys(COMMANDS),
];

// Keeps an index inside the list after rows are added or removed
export const clampIndex = (index: number, length: number): number => {
    if (length === 0) return -1;
    return Math.min(Math.max(index, -1), length - 1);
};

export const listKeyboardStep = (
    index: number,
    key: string,
    length: number
): ListKeyResult => {
    const current = clampIndex(index, length);
    const pressed = key.toLowerCase();

    if (length === 0) return { index: -1, command: null };

    // j and k move down and up. They stop at the ends, wrapping around would
    // make it too easy to act on the wrong row.
    if (pressed === "j" || pressed === "arrowdown") {
        return { index: Math.min(current + 1, length - 1), command: null };
    }
    if (pressed === "k" || pressed === "arrowup") {
        // from nothing focused, up goes to the first row like down does
        return { index: Math.max(current - 1, 0), command: null };
    }

    const command = COMMANDS[pressed];
    // an action needs a focused row to act on
    if (command && current >= 0) return { index: current, command };

    return { index: current, command: null };
};
