import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { cn } from "../../util/cn";
import type {
    TicketPriority,
    TicketStatus,
    TicketType,
} from "../../api/tickets";
import StatusTag from "../StatusTag/StatusTag";
import ConfidenceMeter from "../ConfidenceMeter/ConfidenceMeter";
import RationaleDisclosure from "../RationaleDisclosure/RationaleDisclosure";

export type SpecField = { label: string; value: ReactNode };

interface SpecCardProps {
    className?: string;
    id: string; // the ticket key, e.g. ACM-142
    meta?: ReactNode; // quiet words after the identifier, e.g. "updated 2h ago"
    roomy?: boolean; // the full-size card on a request's page: more air, a larger title
    title: ReactNode;
    type?: TicketType | "perf";
    priority?: TicketPriority;
    owner?: string; // e.g. "@callum"
    status?: TicketStatus;
    confidence?: number | null; // 0..1, left out for tickets added by hand
    threshold?: number; // the organisation's approval threshold
    fields?: SpecField[]; // extra rows after type, priority and owner
    description?: ReactNode;
    children?: ReactNode; // the spec body: problem, acceptance criteria
    rationale?: ReactNode;
    rationaleSummary?: ReactNode;
    actions?: ReactNode; // buttons, drawn in sans under a hairline
    selected?: boolean;
    onClick?: () => void;
    step?: number; // entrance order inside a translate stage
}

// A line inside the card that enters a beat after the card itself when it
// sits in a translate stage. Outside one the attribute does nothing.
const lineStep = (offset: number) =>
    ({ "--step": `calc(var(--step-base, 0) + ${offset})` }) as CSSProperties;

// The machine side of a translation: what engineering gets. Ink, hairline
// grid, mono, tight corners. Everything inside re-maps to the on-ink tokens,
// so StatusTag, buttons and text all work unchanged. Its counterpart is AskCard.
const SpecCard = ({
    className,
    id,
    meta,
    roomy,
    title,
    type,
    priority,
    owner,
    status,
    confidence,
    threshold,
    fields,
    description,
    children,
    rationale,
    rationaleSummary,
    actions,
    selected,
    onClick,
    step,
}: SpecCardProps) => {
    const allFields: SpecField[] = [
        ...(type ? [{ label: "type", value: type }] : []),
        ...(priority ? [{ label: "priority", value: priority }] : []),
        ...(owner ? [{ label: "owner", value: owner }] : []),
        ...(fields ?? []),
    ];

    const hasConfidence = confidence !== undefined && confidence !== null;

    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        // keys pressed on a control inside the card belong to that control
        if (event.target !== event.currentTarget) return;

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (onClick) onClick();
        }
    };

    return (
        <article
            className={cn(
                "surface-ink grid-hairline rounded-machine text-small flex flex-col border font-mono",
                roomy ? "gap-4 p-4 sm:p-5" : "gap-3 p-4",
                selected ? "border-forest-text" : "border-hairline-strong",
                onClick && "cursor-pointer",
                className
            )}
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
            aria-pressed={onClick ? (selected ?? false) : undefined}
            onClick={onClick}
            onKeyDown={onClick ? handleKeyDown : undefined}
            data-step={step !== undefined ? "" : undefined}
            style={
                {
                    ...(step !== undefined ? { "--step": step } : {}),
                    "--step-base": "var(--step, 0)",
                } as CSSProperties
            }
        >
            {/* Identifier and status */}
            <header
                className="flex items-center justify-between gap-3"
                data-step=""
                style={lineStep(0)}
            >
                <span className="text-fg-muted text-meta flex min-w-0 items-baseline gap-2.5">
                    <span className="shrink-0 tabular-nums">{id}</span>
                    {meta && (
                        <span className="text-fg-faint truncate font-sans">
                            {meta}
                        </span>
                    )}
                </span>
                {status && <StatusTag status={status} />}
            </header>

            <h3
                className={cn(
                    "leading-snug font-medium",
                    roomy ? "text-lead -mt-1.5" : "text-body"
                )}
                data-step=""
                style={lineStep(0.15)}
            >
                {title}
            </h3>

            {(allFields.length > 0 || description || children) && (
                <div
                    className={cn("flex flex-col", roomy ? "gap-4" : "gap-3")}
                    data-step=""
                    style={lineStep(0.3)}
                >
                    {allFields.length > 0 && (
                        <dl className="text-meta grid grid-cols-2 gap-x-6 gap-y-1.5">
                            {allFields.map((field) => (
                                <div
                                    key={field.label}
                                    className="flex min-w-0 items-baseline gap-2"
                                >
                                    <dt className="text-fg-faint shrink-0">
                                        {field.label}
                                    </dt>
                                    <dd className="min-w-0 truncate">
                                        {field.value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {description && (
                        <div className="text-fg-muted leading-relaxed">
                            {description}
                        </div>
                    )}
                    {children}
                </div>
            )}

            {hasConfidence && (
                <ConfidenceMeter value={confidence} threshold={threshold} />
            )}

            {rationale && (
                <RationaleDisclosure summary={rationaleSummary}>
                    {rationale}
                </RationaleDisclosure>
            )}

            {actions && (
                <div className="border-hairline flex flex-wrap items-center gap-2 border-t pt-3 font-sans">
                    {actions}
                </div>
            )}
        </article>
    );
};

export default SpecCard;
