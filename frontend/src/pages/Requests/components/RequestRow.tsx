import type { Request } from "../../../api/requests";
import PanelRow from "../../../components/Panel/PanelRow";
import StatusTag from "../../../components/StatusTag/StatusTag";
import UserAvatar from "../../../components/UserAvatar/UserAvatar";
import { requestSnippet, statusLabel } from "../../../constants/status";
import { formatDateTime, relativeTime } from "../../../util/date";
import { fullName, requesterProfile } from "../../../util/people";

interface RequestRowProps {
    request: Request;
}

const SOURCE_PHRASES: Record<Request["source"], string> = {
    web: "in booth",
    slack: "from slack",
    teams: "from teams",
    cli: "from the cli",
    api: "through the api",
};

const ticketCount = (count: number) =>
    count === 0 ? "no tickets" : count === 1 ? "1 ticket" : `${count} tickets`;

// One ask in the list: what was said, who said it and how, where it has got
// to. A real link, so it opens in a new tab like any other. From sm up the
// facts sit in fixed columns so they can be read down the list; on a phone
// the title takes the full width and the facts go on a line beneath it.
const RequestRow = ({ request }: RequestRowProps) => {
    const snippet = requestSnippet(request.raw_input, 110);
    const name = fullName(request.requester);
    const heading = request.title ?? snippet;
    const who = name || "someone who has left";

    return (
        <PanelRow
            to={`/requests/${request.id}`}
            aria-label={`${heading}. ${statusLabel(request.status)}, ${ticketCount(request.ticket_count)}, asked by ${who} ${relativeTime(request.created_at)}`}
            className="flex-col items-stretch gap-x-3.5 gap-y-2 sm:flex-row sm:items-center"
        >
            <div className="min-w-0 flex-1 space-y-0.5">
                <p
                    className="text-fg text-body line-clamp-2 font-medium sm:line-clamp-1"
                    title={heading}
                >
                    {heading}
                </p>
                <p className="text-fg-muted text-small hidden truncate sm:block">
                    {/* with a title, the second line is the ask itself */}
                    {request.title ? `${snippet} ` : ""}
                    <span className="text-fg-faint">
                        {request.title ? "" : `${request.mode}, `}
                        {SOURCE_PHRASES[request.source]}
                    </span>
                </p>
            </div>

            <div className="flex items-center gap-3.5">
                <span className="text-fg-muted text-small order-2 shrink-0 tabular-nums sm:order-none sm:w-18 sm:text-right">
                    {ticketCount(request.ticket_count)}
                </span>
                {/* a fixed column, so the tags line up down the list */}
                <span className="order-1 flex shrink-0 justify-start sm:order-none sm:w-28">
                    <StatusTag status={request.status} />
                </span>
                <span
                    className="order-4 ml-auto shrink-0 sm:order-none sm:ml-0"
                    title={
                        name
                            ? `asked by ${name}`
                            : "the requester is no longer in this organisation"
                    }
                >
                    <UserAvatar
                        profile={requesterProfile(request.requester)}
                        size="sm"
                    />
                </span>
                <time
                    dateTime={request.created_at}
                    title={formatDateTime(request.created_at)}
                    className="text-fg-faint text-small order-3 shrink-0 tabular-nums sm:order-none sm:w-18 sm:text-right"
                >
                    {relativeTime(request.created_at)}
                </time>
            </div>
        </PanelRow>
    );
};

export default RequestRow;
