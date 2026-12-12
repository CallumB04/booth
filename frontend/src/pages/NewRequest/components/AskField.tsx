import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { cn } from "../../../util/cn";

interface AskFieldProps {
    value: string;
    label: string; // what the field is, for assistive tech
    opener: string; // the faint first line shown while the page is blank
    prompts: string[]; // what a good ask says, shown until typing starts
    onChange: (value: string) => void;
    onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}

// The ask, written on paper in the same generous type it is later read in.
// The sheet grows with the writing, there is no box inside the box. While the
// page is blank, a few plain prompts sit where the words will go and fade the
// moment typing starts: guidance, not a form.
const AskField = ({
    value,
    label,
    opener,
    prompts,
    onChange,
    onKeyDown,
}: AskFieldProps) => {
    const ref = useRef<HTMLTextAreaElement>(null);
    const guideId = useId();
    const blank = value.length === 0;

    // grow with the text, never scroll inside the sheet
    useEffect(() => {
        const field = ref.current;
        if (!field) return;
        field.style.height = "auto";
        field.style.height = `${field.scrollHeight}px`;
    }, [value]);

    return (
        <div className="grid min-h-52 sm:min-h-64">
            {/* the guide and the field share one cell, so nothing jumps */}
            <div
                aria-hidden="true"
                className={cn(
                    "pointer-events-none col-start-1 row-start-1 space-y-5 transition-opacity duration-(--dur-quick) select-none",
                    blank ? "opacity-100" : "opacity-0"
                )}
            >
                <p className="text-fg-disabled text-lead sm:text-h4 leading-normal">
                    {opener}
                </p>
                <div className="space-y-1.5">
                    <p className="text-fg-faint text-small">
                        a good ask usually says
                    </p>
                    <ul className="text-fg-muted text-small space-y-1">
                        {prompts.map((prompt) => (
                            <li key={prompt} className="flex gap-2.5">
                                <span className="bg-hairline-strong mt-2.25 h-px w-3 shrink-0" />
                                {prompt}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <textarea
                ref={ref}
                rows={1}
                value={value}
                autoFocus
                aria-label={label}
                aria-describedby={guideId}
                spellCheck
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={onKeyDown}
                className="text-fg text-lead sm:text-h4 caret-forest col-start-1 row-start-1 block size-full min-h-full resize-none overflow-hidden bg-transparent leading-normal focus-visible:outline-none"
            />

            {/* the same guidance for a screen reader, which cannot see the fade */}
            <p id={guideId} className="sr-only">
                {opener}. a good ask usually says: {prompts.join("; ")}.
            </p>
        </div>
    );
};

export default AskField;
