import type { CSSProperties, ReactNode } from "react";
import { cn } from "../../util/cn";
import type { RequestSource } from "../../api/requests";

export type AskSource = RequestSource | "discord" | "chat" | "transcript";

interface AskCardProps {
    className?: string;
    children: ReactNode; // the ask, in the person's own words
    author?: string;
    source?: AskSource;
    time?: string; // already formatted, e.g. "2m ago"
    footer?: ReactNode;
    step?: number; // entrance order inside a translate stage
}

const SOURCE_PHRASES: Record<AskSource, string> = {
    web: "in booth",
    slack: "from slack",
    teams: "from teams",
    discord: "from discord",
    cli: "from the cli",
    api: "through the api",
    chat: "in chat",
    transcript: "from a transcript",
};

// The human side of a translation: what someone asked for, as they said it.
// Paper, generous sans, soft corners. Its counterpart is SpecCard.
const AskCard = ({
    className,
    children,
    author,
    source,
    time,
    footer,
    step,
}: AskCardProps) => {
    // reads as a sentence fragment: "callum, from slack, 2m ago"
    const meta = [author, source && SOURCE_PHRASES[source], time]
        .filter(Boolean)
        .join(", ");

    return (
        <article
            className={cn(
                "surface-paper border-hairline rounded-card flex flex-col gap-3 border p-5",
                className
            )}
            data-step={step !== undefined ? "" : undefined}
            style={
                step !== undefined
                    ? ({ "--step": step } as CSSProperties)
                    : undefined
            }
        >
            {meta && <p className="text-fg-muted text-meta">{meta}</p>}
            <div className="text-lead max-w-[60ch] leading-[1.6] whitespace-pre-line">
                {children}
            </div>
            {footer}
        </article>
    );
};

interface AskMarkProps {
    children: ReactNode;
    step?: number; // order the highlights run in, starting at 0
}

// A phrase in the ask that booth picked up on. Inside a translate stage the
// mint runs in from the left, outside one it is simply highlighted.
export const AskMark = ({ children, step = 0 }: AskMarkProps) => {
    return (
        <mark className="ask-mark" style={{ "--step": step } as CSSProperties}>
            {children}
        </mark>
    );
};

export default AskCard;
