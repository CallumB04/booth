import { useEffect, useRef, useState } from "react";
import {
    LIST_KEYS,
    clampIndex,
    listKeyboardStep,
    type ListCommand,
} from "./listKeyboard";

type ListKeyboardOptions = {
    length: number;
    enabled?: boolean;
    onCommand: (command: ListCommand, index: number) => void;
};

const isTypingTarget = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable);

// j/k to move through a list, enter/a/r/e to act on the focused row. Ignored
// while typing, while a popup is open, and when a modifier is held so browser
// shortcuts keep working.
const useListKeyboard = ({
    length,
    enabled = true,
    onCommand,
}: ListKeyboardOptions) => {
    const [rawIndex, setFocusedIndex] = useState<number>(-1);
    const focusedIndex = clampIndex(rawIndex, length);

    // the listener reads the latest values without re-subscribing each render
    const latest = useRef({ focusedIndex, length, onCommand });
    useEffect(() => {
        latest.current = { focusedIndex, length, onCommand };
    });

    useEffect(() => {
        if (!enabled) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            if (!LIST_KEYS.includes(event.key.toLowerCase())) return;
            if (isTypingTarget(event.target)) return;
            if (document.querySelector("dialog[open]")) return;
            // enter and the arrows on a focused button, tab or menu belong to it
            const onControl =
                event.target instanceof HTMLElement &&
                event.target.closest(
                    "button, a, [role='tab'], [role='listbox']"
                );
            if (
                onControl &&
                (event.key === "Enter" || event.key.startsWith("Arrow"))
            ) {
                return;
            }

            const state = latest.current;
            const result = listKeyboardStep(
                state.focusedIndex,
                event.key,
                state.length
            );
            if (result.index === state.focusedIndex && !result.command) return;

            event.preventDefault();
            setFocusedIndex(result.index);
            if (result.command) state.onCommand(result.command, result.index);
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [enabled]);

    return { focusedIndex, setFocusedIndex };
};

export default useListKeyboard;
