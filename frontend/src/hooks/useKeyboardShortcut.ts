import { useEffect, useRef } from "react";

type ShortcutOptions = {
    enabled?: boolean;
    // Shortcuts are ignored while a modal dialog is open, so "a" on a page
    // cannot approve something behind a popup. Set this for shortcuts that
    // belong to the dialog itself.
    whileDialogOpen?: boolean;
};

const isTypingTarget = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return false;

    return (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
    );
};

// Does the event match a combination such as ["mod", "k"] or ["a"]? "mod" is
// cmd on a mac and ctrl elsewhere. Exported for tests and one-off handlers.
export const matchesShortcut = (
    event: Pick<
        KeyboardEvent,
        "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
    >,
    keys: string[]
): boolean => {
    const wantsMod = keys.includes("mod");
    const wantsShift = keys.includes("shift");
    const wantsAlt = keys.includes("alt");
    const key = keys.find((k) => k !== "mod" && k !== "shift" && k !== "alt");
    if (!key) return false;

    const hasMod = event.metaKey || event.ctrlKey;
    if (wantsMod !== hasMod) return false;
    if (wantsAlt !== event.altKey) return false;
    // shift is only checked for named keys and letters: "?" needs shift on
    // most layouts and should still match ["?"]
    if (wantsShift && !event.shiftKey) return false;
    if (!wantsShift && event.shiftKey && key.length > 1) return false;

    const pressed = event.key === "Escape" ? "esc" : event.key.toLowerCase();
    return pressed === key.toLowerCase();
};

// Runs the handler when the combination is pressed anywhere on the page.
// Without a modifier the shortcut is ignored while the user is typing in an
// input, textarea, select or contenteditable.
const useKeyboardShortcut = (
    keys: string[] | undefined,
    handler: (event: KeyboardEvent) => void,
    { enabled = true, whileDialogOpen = false }: ShortcutOptions = {}
) => {
    // keep the latest handler without re-subscribing every render
    const handlerRef = useRef(handler);
    useEffect(() => {
        handlerRef.current = handler;
    });

    const combination = keys?.join("+");

    useEffect(() => {
        if (!enabled || !combination) return;
        const wanted = combination.split("+");

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.repeat || !matchesShortcut(event, wanted)) return;
            if (!wanted.includes("mod") && isTypingTarget(event.target)) return;
            if (!whileDialogOpen && document.querySelector("dialog[open]")) {
                return;
            }

            event.preventDefault();
            handlerRef.current(event);
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [combination, enabled, whileDialogOpen]);
};

export default useKeyboardShortcut;
