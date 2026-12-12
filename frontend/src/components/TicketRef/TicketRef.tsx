import { cn } from "../../util/cn";
import type { Ticket } from "../../api/tickets";

interface TicketRefProps {
    className?: string;
    ticket: Pick<Ticket, "key">;
}

// booth's own key for a ticket, ACM-142: the same on its card, in the inbox,
// the sent log, a toast and the command palette. Mono, because it is
// something a machine issued. Never the destination's key, see TrackerLink.
const TicketRef = ({ className, ticket }: TicketRefProps) => {
    return (
        <span
            className={cn(
                "text-meta shrink-0 font-mono whitespace-nowrap tabular-nums",
                className
            )}
        >
            {ticket.key}
        </span>
    );
};

export default TicketRef;
