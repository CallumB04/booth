import { useRef, useState, type KeyboardEvent } from "react";
import { cn } from "../../util/cn";

interface InlineEditTextProps {
    className?: string; // shared by the text and the field, set type styles here
    value: string;
    placeholder?: string; // shown in place of an empty value
    disabled?: boolean; // plain text, not editable
    allowEmpty?: boolean; // otherwise an emptied field reverts
    "aria-label"?: string;
    onSave: (value: string) => void;
}

// Text that becomes a field when clicked. Enter or leaving the field saves,
// Escape puts the old value back.
const InlineEditText = ({
    className,
    value,
    placeholder,
    disabled,
    allowEmpty,
    "aria-label": ariaLabel,
    onSave,
}: InlineEditTextProps) => {
    const [editing, setEditing] = useState<boolean>(false);
    const [draft, setDraft] = useState<string>(value);

    // set by Escape so the blur that follows does not save
    const cancelled = useRef<boolean>(false);

    const start = () => {
        cancelled.current = false;
        setDraft(value);
        setEditing(true);
    };

    const finish = () => {
        setEditing(false);
        if (cancelled.current) return;

        const next = draft.trim();
        if (next === value.trim()) return;
        if (!next && !allowEmpty) return;

        onSave(next);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
        }

        if (event.key === "Escape") {
            // keep Escape from also closing a popup the field sits in
            event.preventDefault();
            event.stopPropagation();
            cancelled.current = true;
            event.currentTarget.blur();
        }
    };

    const shared = "rounded-control -mx-1.5 min-w-0 px-1.5 py-0.5";

    if (disabled) {
        return (
            <span className={cn(shared, "block truncate", className)}>
                {value || placeholder}
            </span>
        );
    }

    if (editing) {
        return (
            <input
                autoFocus
                value={draft}
                placeholder={placeholder}
                aria-label={ariaLabel ?? placeholder ?? "edit"}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={finish}
                onKeyDown={handleKeyDown}
                onFocus={(event) => event.currentTarget.select()}
                className={cn(
                    shared,
                    "bg-control-bg placeholder:text-fg-disabled block w-full",
                    className
                )}
            />
        );
    }

    return (
        <button
            type="button"
            title="click to edit"
            aria-label={ariaLabel ? `${ariaLabel}: ${value}` : undefined}
            onClick={start}
            className={cn(
                shared,
                "hover:bg-surface-hover block max-w-full cursor-text truncate text-left transition-colors duration-(--dur-instant)",
                !value && "text-fg-disabled",
                className
            )}
        >
            {value || placeholder}
        </button>
    );
};

export default InlineEditText;
