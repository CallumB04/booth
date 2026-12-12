import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SearchXIcon, SendIcon } from "lucide-react";
import Dropdown from "../../components/Dropdown/Dropdown";
import EmptyStateCard from "../../components/EmptyStateCard/EmptyStateCard";
import ErrorState from "../../components/ErrorState/ErrorState";
import Page from "../../components/Page/Page";
import Panel from "../../components/Panel/Panel";
import ProviderIcon from "../../components/ProviderIcon/ProviderIcon";
import SearchBar from "../../components/SearchBar/SearchBar";
import SkeletonRow from "../../components/Skeleton/SkeletonRow";
import { useConnections } from "../../hooks/queries/useConnections";
import { useMembers } from "../../hooks/queries/useOrganisationAdmin";
import { useTickets } from "../../hooks/queries/useTickets";
import usePageTitle from "../../hooks/usePageTitle";
import { formatDateTime, relativeTime } from "../../util/date";
import { nameOfMember } from "../../util/people";
import TicketRef from "../../components/TicketRef/TicketRef";
import TrackerLink from "../../components/TrackerLink/TrackerLink";
import { destinationLabel } from "../../util/tickets";

const ANY = "any";

const PENDING_EXPLANATION =
    "booth has recorded this ticket as sent, but the destination hasn't answered with a key and a link yet.";

// The record of what left booth: every sent ticket, where it went, and on
// whose word. Read-only on purpose. It is here so that anyone can check what
// booth did in their name.
const SentPage = () => {
    usePageTitle("sent / booth");

    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const search = params.get("q") ?? "";
    const destinationId = params.get("destination") ?? ANY;

    const { data, isPending, error, refetch, isRefetching } = useTickets({
        status: "sent",
    });
    const { data: members } = useMembers();
    const { data: connections } = useConnections();

    const setParam = (key: string, value: string | undefined) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
    };

    const sent = [...(data ?? [])].sort((a, b) =>
        (b.sent_at ?? "").localeCompare(a.sent_at ?? "")
    );

    // only destinations something was actually sent to are worth filtering by
    const usedDestinations = (connections ?? []).filter((c) =>
        sent.some((t) => t.destination_connection_id === c.id)
    );

    const needle = search.trim().toLowerCase();
    const visible = sent.filter(
        (t) =>
            (destinationId === ANY ||
                t.destination_connection_id === destinationId) &&
            (!needle ||
                t.title.toLowerCase().includes(needle) ||
                t.key.toLowerCase().includes(needle) ||
                (t.external_key ?? "").toLowerCase().includes(needle))
    );

    return (
        <Page
            title="sent"
            navigation={
                <>
                    <SearchBar
                        containerClassName="w-full sm:w-64"
                        placeholder="search by title or key"
                        value={search}
                        onChange={(value) => setParam("q", value || undefined)}
                    />
                    {usedDestinations.length > 1 && (
                        <Dropdown
                            size="sm"
                            className="h-9"
                            inlineLabel="sent to"
                            options={[
                                { label: "anywhere", value: ANY },
                                ...usedDestinations.map((c) => ({
                                    label: destinationLabel(c),
                                    value: c.id,
                                })),
                            ]}
                            value={destinationId}
                            onChange={(value) =>
                                setParam(
                                    "destination",
                                    value === ANY ? undefined : value
                                )
                            }
                        />
                    )}
                </>
            }
        >
            {error && !data ? (
                <ErrorState
                    title="couldn't load the sent log"
                    error={error}
                    onRetry={refetch}
                    retrying={isRefetching}
                />
            ) : isPending ? (
                <Panel>
                    <div role="status" aria-label="loading sent tickets">
                        {Array.from({ length: 6 }, (_, index) => (
                            <SkeletonRow key={index} />
                        ))}
                    </div>
                </Panel>
            ) : sent.length === 0 ? (
                <EmptyStateCard
                    icon={<SendIcon size={20} strokeWidth={1.75} />}
                    title="nothing has been sent yet"
                    description="once a ticket is approved and sent, it's listed here with who approved it, who sent it and when. approved tickets are waiting in the inbox."
                    button={{
                        label: "open the inbox",
                        onClick: () => navigate("/inbox?tab=approved"),
                    }}
                />
            ) : visible.length === 0 ? (
                <EmptyStateCard
                    icon={<SearchXIcon size={20} strokeWidth={1.75} />}
                    title="nothing matches these filters"
                    description="no sent ticket fits what you've searched for. clear the filters to see the whole log."
                    button={{
                        label: "clear filters",
                        onClick: () => setParams({}, { replace: true }),
                    }}
                />
            ) : (
                <Panel>
                    <ul aria-label="sent tickets">
                        {visible.map((ticket) => {
                            const connection = connections?.find(
                                (c) => c.id === ticket.destination_connection_id
                            );
                            const approver = nameOfMember(
                                members,
                                ticket.approved_by
                            );
                            const sender = nameOfMember(
                                members,
                                ticket.sent_by
                            );

                            return (
                                <li
                                    key={ticket.id}
                                    className="border-b-hairline flex flex-col gap-x-5 gap-y-1.5 border-b px-4 py-3 last:border-b-0 md:flex-row md:items-center"
                                >
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                        <Link
                                            to={`/requests/${ticket.request_id}#ticket-${ticket.id}`}
                                            title={ticket.title}
                                            className="text-fg text-body rounded-machine line-clamp-2 font-medium underline-offset-3 hover:underline md:line-clamp-1"
                                        >
                                            {ticket.title}
                                        </Link>
                                        <p className="text-fg-muted text-small flex min-w-0 items-baseline gap-2">
                                            <TicketRef ticket={ticket} />
                                            <span className="truncate">
                                                {approver
                                                    ? `approved by ${approver}`
                                                    : "approver not recorded"}
                                                ,{" "}
                                                {sender
                                                    ? sender === approver
                                                        ? "who also sent it"
                                                        : `sent by ${sender}`
                                                    : "sender not recorded"}
                                            </span>
                                        </p>
                                    </div>

                                    {/* where it went, and what the tracker calls it there */}
                                    <div
                                        className="flex shrink-0 items-center gap-2.5 md:w-52"
                                        title={
                                            ticket.external_url
                                                ? undefined
                                                : PENDING_EXPLANATION
                                        }
                                    >
                                        {connection && (
                                            <ProviderIcon
                                                provider={connection.provider}
                                                size={13}
                                            />
                                        )}
                                        <TrackerLink
                                            ticket={ticket}
                                            provider={connection?.provider}
                                        />
                                    </div>

                                    {ticket.sent_at && (
                                        <time
                                            dateTime={ticket.sent_at}
                                            title={formatDateTime(
                                                ticket.sent_at
                                            )}
                                            className="text-fg-faint text-small shrink-0 tabular-nums md:w-20 md:text-right"
                                        >
                                            {relativeTime(ticket.sent_at)}
                                        </time>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                    {visible.some((t) => !t.external_url) && (
                        <p className="border-hairline bg-surface-sunken text-fg-muted text-small border-t px-4 py-3">
                            link pending: {PENDING_EXPLANATION}
                        </p>
                    )}
                </Panel>
            )}
        </Page>
    );
};

export default SentPage;
