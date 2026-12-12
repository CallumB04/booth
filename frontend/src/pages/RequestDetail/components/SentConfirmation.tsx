import { CheckIcon } from "lucide-react";
import type { Connection } from "../../../api/connections";
import type { OrganisationMember } from "../../../api/organisations";
import type { Ticket } from "../../../api/tickets";
import LinkButton from "../../../components/Button/LinkButton";
import { PROVIDER_LABELS } from "../../../components/ProviderIcon/providerLabels";
import TicketRef from "../../../components/TicketRef/TicketRef";
import TrackerLink from "../../../components/TrackerLink/TrackerLink";
import { formatDateTime } from "../../../util/date";
import { nameOfMember } from "../../../util/people";

interface SentConfirmationProps {
    tickets: Ticket[];
    connections: Connection[];
    members: OrganisationMember[];
}

// "jira", "jira and linear", "jira, linear and github"
const listOf = (items: string[]): string => {
    if (items.length <= 1) return items[0] ?? "";
    return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
};

const unique = (items: string[]) => [...new Set(items.filter(Boolean))];

// The end of the loop, and the moment the whole product exists for: the ask
// has become tickets and they have gone. Says where, on whose word, and what
// to do next.
const SentConfirmation = ({
    tickets,
    connections,
    members,
}: SentConfirmationProps) => {
    const sent = tickets.filter((t) => t.status === "sent");
    if (sent.length === 0) return null;

    const destinations = unique(
        sent.map((t) => {
            const connection = connections.find(
                (c) => c.id === t.destination_connection_id
            );
            return connection ? PROVIDER_LABELS[connection.provider] : "";
        })
    );
    const approvers = unique(
        sent.map((t) => nameOfMember(members, t.approved_by))
    );
    const senders = unique(sent.map((t) => nameOfMember(members, t.sent_by)));
    const sameHands =
        approvers.length > 0 &&
        approvers.length === senders.length &&
        approvers.every((name) => senders.includes(name));
    const lastSentAt = sent
        .map((t) => t.sent_at)
        .filter((at): at is string => !!at)
        .sort()
        .at(-1);
    const anyPending = sent.some((t) => !t.external_url);

    return (
        <section
            aria-labelledby="sent-heading"
            className="border-mint-strong bg-mint rounded-card space-y-5 border p-6"
        >
            <div className="flex items-start gap-4">
                <span
                    aria-hidden="true"
                    className="bg-forest text-on-forest rounded-pill flex size-11 shrink-0 items-center justify-center"
                >
                    <CheckIcon size={22} strokeWidth={2.5} />
                </span>
                <div className="min-w-0 space-y-1">
                    <h2
                        id="sent-heading"
                        className="text-fg text-h4 type-heading"
                    >
                        sent
                        {destinations.length > 0
                            ? ` to ${listOf(destinations)}`
                            : ""}
                    </h2>
                    <p className="text-fg-muted text-small">
                        {sent.length} {sent.length === 1 ? "ticket" : "tickets"}
                        {sameHands
                            ? `, approved and sent by ${listOf(approvers)}`
                            : `${approvers.length > 0 ? `, approved by ${listOf(approvers)}` : ""}${senders.length > 0 ? `, sent by ${listOf(senders)}` : ""}`}
                        {lastSentAt && `, ${formatDateTime(lastSentAt)}`}
                    </p>
                </div>
            </div>

            <ul className="border-mint-strong border-t">
                {sent.map((ticket) => (
                    <li
                        key={ticket.id}
                        className="border-mint-strong flex items-baseline justify-between gap-4 border-b py-2.5"
                    >
                        <span className="flex min-w-0 items-baseline gap-2.5">
                            <TicketRef
                                ticket={ticket}
                                className="text-fg-muted"
                            />
                            <span className="text-fg text-body truncate">
                                {ticket.title}
                            </span>
                        </span>
                        <TrackerLink
                            className="shrink-0"
                            ticket={ticket}
                            provider={
                                connections.find(
                                    (c) =>
                                        c.id ===
                                        ticket.destination_connection_id
                                )?.provider
                            }
                        />
                    </li>
                ))}
            </ul>

            {anyPending && (
                <p className="text-fg-muted text-small measure">
                    link pending means booth has recorded the ticket as sent but
                    the destination hasn't answered with a key and a link.
                    they'll appear here and in the sent log when it does.
                </p>
            )}

            <div className="flex flex-wrap gap-2.5">
                <LinkButton variant="primary" to="/new">
                    new request
                </LinkButton>
                <LinkButton variant="secondary" to="/sent">
                    view the sent log
                </LinkButton>
            </div>
        </section>
    );
};

export default SentConfirmation;
