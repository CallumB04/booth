import type { KeyboardEvent } from "react";
import { ALL_REQUEST_MODES, type RequestMode } from "../../../api/requests";
import { cn } from "../../../util/cn";

interface ModeSwitchProps {
    mode: RequestMode;
    onChange: (mode: RequestMode) => void;
}

const MODES: Record<RequestMode, { label: string; hint: string }> = {
    quick: {
        label: "quick ask",
        hint: "one thing, said the way you'd say it out loud.",
    },
    chat: {
        label: "talk it through",
        hint: "start rough and keep adding to it as it gets clearer.",
    },
    transcript: {
        label: "transcript",
        hint: "a call, a thread or meeting notes with several asks in it.",
    },
};

// Three ways in, each saying what it is for. A radio group, so the arrow keys
// move between them and tab goes straight on to the writing. Every option's
// hint is on screen from the sm breakpoint up; a phone shows the chosen one.
const ModeSwitch = ({ mode, onChange }: ModeSwitchProps) => {
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
        const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
        if (!forward && !back) return;
        event.preventDefault();

        const index = ALL_REQUEST_MODES.indexOf(mode);
        const count = ALL_REQUEST_MODES.length;
        const next =
            ALL_REQUEST_MODES[(index + (forward ? 1 : -1) + count) % count];
        onChange(next);

        const radios =
            event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]');
        radios[ALL_REQUEST_MODES.indexOf(next)]?.focus();
    };

    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label="how to ask"
                onKeyDown={handleKeyDown}
                className="border-hairline bg-surface-sunken rounded-card grid grid-cols-3 gap-0.5 border p-0.5"
            >
                {ALL_REQUEST_MODES.map((m) => {
                    const active = m === mode;
                    return (
                        <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            tabIndex={active ? 0 : -1}
                            onClick={() => onChange(m)}
                            className={cn(
                                "rounded-control flex min-h-10 cursor-pointer flex-col justify-center gap-0.5 border px-2 py-2 text-center transition-colors duration-(--dur-instant) select-none sm:px-3.5 sm:py-2.5 sm:text-left",
                                active
                                    ? "bg-surface border-hairline-strong text-fg"
                                    : "text-fg-muted hover:text-fg border-transparent"
                            )}
                        >
                            <span className="text-small font-medium whitespace-nowrap">
                                {MODES[m].label}
                            </span>
                            <span
                                className={cn(
                                    "text-meta hidden sm:block",
                                    active ? "text-fg-muted" : "text-fg-faint"
                                )}
                            >
                                {MODES[m].hint}
                            </span>
                        </button>
                    );
                })}
            </div>
            <p className="text-fg-muted text-small sm:hidden">
                {MODES[mode].hint}
            </p>
        </div>
    );
};

export default ModeSwitch;
