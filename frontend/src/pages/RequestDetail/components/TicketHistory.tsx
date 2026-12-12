import type { OrganisationMember } from "../../../api/organisations";
import type { TicketEvent } from "../../../api/tickets";
import SkeletonText from "../../../components/Skeleton/SkeletonText";
import { toUserMessage } from "../../../api/errors";
import { useTicket } from "../../../hooks/queries/useTickets";
import { formatDateTime } from "../../../util/date";
import { nameOfMember } from "../../../util/people";

interface TicketHistoryProps {
    ticketId: string;
    members: OrganisationMember[];
}

const VERBS: Record<TicketEvent["kind"], string> = {
    created: "created this",
    edited: "edited it",
    approved: "approved it",
    rejected: "rejected it",
    reassigned: "changed who it goes to",
    sent: "sent it",
};

// What an event's payload adds, when it adds anything worth reading
const detailOf = (event: TicketEvent): string => {
    const { reason, fields, from_status } = event.payload as {
        reason?: unknown;
        fields?: unknown;
        from_status?: unknown;
    };
    if (typeof reason === "string" && reason) return `reason: ${reason}`;
    if (typeof from_status === "string") {
        return `moved back to draft from ${from_status.replaceAll("_", " ")}`;
    }
    if (Array.isArray(fields) && fields.length > 0) {
        return fields
            .filter((f): f is string => typeof f === "string")
            .map((f) => f.replace(/_id$/, "").replaceAll("_", " "))
            .join(", ");
    }
    return "";
};

// The audit trail of one ticket: who did what and when. Fetched when the
// history is opened, not before.
const TicketHistory = ({ ticketId, members }: TicketHistoryProps) => {
    const { data, isPending, error } = useTicket(ticketId);

    if (isPending) return <SkeletonText lines={2} className="max-w-xs" />;
    if (error || !data) {
        return (
            <p className="text-fg-muted text-small">
                the history couldn't be loaded. {toUserMessage(error)}
            </p>
        );
    }
    if (data.events.length === 0) {
        return (
            <p className="text-fg-muted text-small">nothing recorded yet.</p>
        );
    }

    return (
        <ol className="text-small flex flex-col gap-1.5">
            {data.events.map((event) => {
                const detail = detailOf(event);
                return (
                    <li key={event.id} className="flex flex-wrap gap-x-2">
                        <span className="text-fg">
                            {/* a null actor means booth did it */}
                            {event.actor_id
                                ? nameOfMember(members, event.actor_id)
                                : "booth"}{" "}
                            {VERBS[event.kind] ?? event.kind}
                        </span>
                        <time
                            dateTime={event.created_at}
                            className="text-fg-faint"
                        >
                            {formatDateTime(event.created_at)}
                        </time>
                        {detail && (
                            <span className="text-fg-muted w-full">
                                {detail}
                            </span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
};

export default TicketHistory;
