import { cn } from "../../util/cn";
import type { TicketPriority } from "../../api/tickets";

interface PriorityFlagProps {
    className?: string;
    priority: TicketPriority;
    size?: number;
}

// Written out in full, tailwind only picks up literal class names. Medium is
// neutral on purpose: amber means "needs a human" and nothing else.
const COLOR_CLASSES: Record<TicketPriority, string> = {
    low: "text-fg-faint",
    medium: "text-fg-muted",
    high: "text-danger",
};

// Shorthand for priority wherever a tag is too heavy. Low is an outline, medium
// and high are filled, so the three are told apart without relying on colour.
const PriorityFlag = ({
    className,
    priority,
    size = 11,
}: PriorityFlagProps) => {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={priority === "low" ? "none" : "currentColor"}
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn("shrink-0", COLOR_CLASSES[priority], className)}
        >
            <path d="M5 19V5l7 4.5L19 5v14l-7-4.5z" />
        </svg>
    );
};

export default PriorityFlag;
