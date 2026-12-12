import { cn } from "../../util/cn";
import type { TicketPriority } from "../../api/tickets";
import PriorityFlag from "./PriorityFlag";

interface PriorityTagProps {
    className?: string;
    priority: TicketPriority;
}

const TEXT_CLASSES: Record<TicketPriority, string> = {
    low: "text-fg-faint",
    medium: "text-fg-muted",
    high: "text-danger-text",
};

const PriorityTag = ({ className, priority }: PriorityTagProps) => {
    return (
        <span
            className={cn(
                "border-hairline rounded-control text-small flex h-6 w-max items-center gap-1.5 border px-2 lowercase",
                TEXT_CLASSES[priority],
                className
            )}
        >
            <PriorityFlag priority={priority} size={10} />
            {priority}
        </span>
    );
};

export default PriorityTag;
