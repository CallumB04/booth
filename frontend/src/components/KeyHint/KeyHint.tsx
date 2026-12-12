import { cn } from "../../util/cn";

interface KeyHintProps {
    className?: string;
    // "mod" is cmd on a mac and ctrl elsewhere. Others: "shift", "alt",
    // "enter", "esc", "up", "down", or any single character.
    keys: string[];
}

const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.userAgent);

const KEY_LABELS: Record<string, string> = {
    mod: isMac ? "⌘" : "ctrl",
    shift: "shift",
    alt: isMac ? "⌥" : "alt",
    enter: "↵",
    esc: "esc",
    up: "↑",
    down: "↓",
};

// A keyboard shortcut drawn as key caps. Sans, because key caps are part of
// the interface, not something a machine wrote.
const KeyHint = ({ className, keys }: KeyHintProps) => {
    return (
        <span
            className={cn(
                "inline-flex shrink-0 items-center gap-0.5",
                className
            )}
        >
            {keys.map((key) => (
                <kbd
                    key={key}
                    className="border-hairline bg-surface-sunken text-fg-muted rounded-machine text-meta flex h-4.5 min-w-4.5 items-center justify-center border px-1 leading-none font-medium"
                >
                    {KEY_LABELS[key] ?? key}
                </kbd>
            ))}
        </span>
    );
};

export default KeyHint;
