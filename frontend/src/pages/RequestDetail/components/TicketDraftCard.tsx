import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import type { Ticket, UpdateTicketBody } from "../../../api/tickets";
import { ALL_TICKET_PRIORITIES, ALL_TICKET_TYPES } from "../../../api/tickets";
import Button from "../../../components/Button/Button";
import ConfidenceMeter from "../../../components/ConfidenceMeter/ConfidenceMeter";
import Dropdown from "../../../components/Dropdown/Dropdown";
import InlineEditText from "../../../components/InlineEditText/InlineEditText";
import Input from "../../../components/Input/Input";
import RejectControl from "../../../components/RejectControl/RejectControl";
import { latestRejection } from "../../../components/RejectControl/rejectReasons";
import SpecCard from "../../../components/SpecCard/SpecCard";
import {
    TICKET_TYPE_LABELS,
    canApprove,
    canEdit,
    canReject,
    canRestore,
    canSend,
    formatConfidence,
    isBelowThreshold,
} from "../../../constants/status";
import {
    useTicket,
    useTicketMutations,
} from "../../../hooks/queries/useTickets";
import useRoutingOptions, {
    NONE,
    toNullable,
} from "../../../hooks/queries/useRoutingOptions";
import { cn } from "../../../util/cn";
import { formatDateTime, relativeTime } from "../../../util/date";
import { nameOfMember } from "../../../util/people";
import { PROVIDER_LABELS } from "../../../components/ProviderIcon/providerLabels";
import { destinationLabel } from "../../../util/tickets";
import TrackerLink from "../../../components/TrackerLink/TrackerLink";
import { TicketSpecEditor, TicketSpecView } from "./TicketSpec";
import TicketHistory from "./TicketHistory";

interface TicketDraftCardProps {
    ticket: Ticket;
    threshold: number | undefined; // the organisation's approval threshold
    canManage: boolean; // owner or admin: may approve, reject, send, restore
    locked: boolean; // the request was discarded, nothing can change
    selected?: boolean; // arrived here from the inbox
    step?: number; // entrance order when the drafts first arrive
    onRevise?: (ticket: Ticket, note: string) => Promise<void>;
}

type RoutingValue = { label: string; value: string };

// Routing once a ticket can no longer change: the same row of cells as the
// pickers, read rather than set
const ReadOnlyRouting = ({ fields }: { fields: RoutingValue[] }) => (
    <dl className="border-hairline -mx-1 grid grid-cols-2 gap-y-1 border-y py-1 sm:grid-cols-[0.75fr_0.8fr_1.25fr_1fr_1.2fr]">
        {fields.map((field) => (
            <div
                key={field.label}
                className="flex min-h-11 min-w-0 flex-col justify-end px-2 py-1.5 last:col-span-2 sm:last:col-span-1"
            >
                <dt className="text-fg-faint text-meta font-sans">
                    {field.label}
                </dt>
                <dd className="truncate" title={field.value}>
                    {field.value}
                </dd>
            </div>
        ))}
    </dl>
);

interface DetailToggleProps {
    open: boolean;
    controls: string;
    children: ReactNode;
    onClick: () => void;
}

// A quiet switch for one of the card's secondary panels
const DetailToggle = ({
    open,
    controls,
    children,
    onClick,
}: DetailToggleProps) => (
    <button
        type="button"
        aria-expanded={open}
        aria-controls={controls}
        onClick={onClick}
        className={cn(
            "hover:text-fg text-small rounded-machine flex h-7 cursor-pointer items-center gap-0.5 transition-colors duration-(--dur-instant) max-sm:h-10",
            open ? "text-fg" : "text-fg-muted"
        )}
    >
        <ChevronRightIcon
            size={14}
            className={cn(
                "-ml-1 shrink-0 transition-transform duration-(--dur-quick)",
                open && "rotate-90"
            )}
        />
        {children}
    </button>
);

type DetailPanel = "why" | "history";

// One drafted ticket on ink, as engineering will get it, with everything a
// reviewer can do to it. Read top to bottom it goes: what it is, who it goes
// to, what it says, why booth thinks so, what you can do. What is offered
// depends on the ticket's status and on the reviewer's role: nobody is shown
// a button the server would refuse.
const TicketDraftCard = ({
    ticket,
    threshold,
    canManage,
    locked,
    selected,
    step,
    onRevise,
}: TicketDraftCardProps) => {
    const { update, approve, reject, send, restore } = useTicketMutations();
    const routing = useRoutingOptions();

    const [editingSpec, setEditingSpec] = useState<boolean>(false);
    const [revising, setRevising] = useState<boolean>(false);
    const [reviseNote, setReviseNote] = useState<string>("");
    const [revisePending, setRevisePending] = useState<boolean>(false);
    const [panel, setPanel] = useState<DetailPanel | null>(null);
    const [rejecting, setRejecting] = useState<boolean>(false);

    const editable = canEdit(ticket) && !locked;
    const patch = (body: UpdateTicketBody) => update.mutate({ ticket, body });

    const destination = routing.connections.find(
        (c) => c.id === ticket.destination_connection_id
    );
    const team = routing.teams.find((t) => t.id === ticket.team_id);
    const belowThreshold =
        threshold !== undefined && isBelowThreshold(ticket, threshold);
    const isManual = ticket.confidence === null;
    const isRejected = ticket.status === "rejected";

    // why it was rejected lives in the audit trail, read only when needed
    const { data: withEvents } = useTicket(ticket.id, isRejected);
    const rejection = isRejected
        ? latestRejection(withEvents?.events ?? [])
        : null;
    const rejectionReason = ticket.rejection_reason || rejection?.reason || "";
    const rejectedBy = rejection
        ? nameOfMember(routing.members, rejection.actorId)
        : "";

    const readOnlyFields: RoutingValue[] = [
        { label: "type", value: TICKET_TYPE_LABELS[ticket.type] },
        { label: "priority", value: ticket.priority },
        {
            label: "owner",
            value:
                nameOfMember(routing.members, ticket.assignee_id) || "nobody",
        },
        { label: "team", value: team?.name ?? "none" },
        {
            label: ticket.status === "sent" ? "sent to" : "send to",
            value: destination ? destinationLabel(destination) : "nowhere",
        },
    ];

    const sentBy = nameOfMember(routing.members, ticket.sent_by);
    const approvedBy = nameOfMember(routing.members, ticket.approved_by);

    const submitRevision = async (event: FormEvent) => {
        event.preventDefault();
        if (!onRevise || !reviseNote.trim()) return;
        setRevisePending(true);
        try {
            await onRevise(ticket, reviseNote.trim());
            setReviseNote("");
            setRevising(false);
        } catch {
            // the page reports the failure, the note stays to send again
        } finally {
            setRevisePending(false);
        }
    };

    const undecided = canApprove(ticket);
    const togglePanel = (next: DetailPanel) =>
        setPanel((current) => (current === next ? null : next));
    const panelId = `ticket-${ticket.id}-detail`;

    const actions = locked ? null : (
        <>
            {undecided && canManage && (
                <>
                    <Button
                        variant="inverse"
                        size="sm"
                        loading={approve.isPending}
                        onClick={() => approve.mutate({ ticket })}
                    >
                        approve
                    </Button>
                    <RejectControl
                        size="sm"
                        align="right"
                        open={rejecting}
                        disabled={!canReject(ticket)}
                        loading={reject.isPending}
                        onOpenChange={setRejecting}
                        onReject={(reason) => reject.mutate({ ticket, reason })}
                    />
                </>
            )}
            {undecided && onRevise && !revising && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setRevising(true)}
                >
                    ask booth to revise
                </Button>
            )}
            {undecided && !canManage && (
                <p className="text-fg-muted text-small">
                    an owner or admin approves tickets.
                </p>
            )}

            {ticket.status === "approved" && canManage && (
                <>
                    <Button
                        variant="inverse"
                        size="sm"
                        disabled={!canSend(ticket)}
                        loading={send.isPending}
                        onClick={() => send.mutate({ ticket })}
                    >
                        send
                        {destination
                            ? ` to ${PROVIDER_LABELS[destination.provider]}`
                            : ""}
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        loading={restore.isPending}
                        onClick={() => restore.mutate({ ticket })}
                    >
                        un-approve
                    </Button>
                    {!canSend(ticket) && (
                        <p className="text-attention-text text-small">
                            choose where to send it first, in the row above.
                        </p>
                    )}
                </>
            )}
            {ticket.status === "approved" && !canManage && (
                <p className="text-fg-muted text-small">
                    approved. an owner or admin sends it.
                </p>
            )}

            {ticket.status === "sent" &&
                (ticket.external_url ? (
                    <TrackerLink
                        ticket={ticket}
                        provider={destination?.provider}
                        className="font-medium"
                    />
                ) : (
                    <p className="text-fg-muted text-small">
                        link pending. booth has recorded this as sent, the
                        destination hasn't given it a link.
                    </p>
                ))}

            {canRestore(ticket) &&
                (canManage ? (
                    <Button
                        variant="secondary"
                        size="sm"
                        loading={restore.isPending}
                        onClick={() => restore.mutate({ ticket })}
                    >
                        restore to draft
                    </Button>
                ) : (
                    <p className="text-fg-muted text-small">
                        an owner or admin can restore it.
                    </p>
                ))}

            {revising && (
                <form
                    className="flex w-full flex-wrap items-center gap-2"
                    onSubmit={submitRevision}
                >
                    <Input
                        containerClassName="min-w-48 flex-1"
                        className="h-8"
                        aria-label="what should change"
                        placeholder="what should change?"
                        value={reviseNote}
                        autoFocus
                        onChange={setReviseNote}
                        onKeyDown={(event) => {
                            if (event.key === "Escape") setRevising(false);
                        }}
                    />
                    <Button
                        variant="secondary"
                        size="sm"
                        type="submit"
                        disabled={!reviseNote.trim()}
                        loading={revisePending}
                    >
                        add to the thread
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRevising(false)}
                    >
                        cancel
                    </Button>
                </form>
            )}
        </>
    );

    return (
        <div
            id={`ticket-${ticket.id}`}
            // the card in use rises above its neighbours so its menus are
            // never painted under the next card
            className="relative scroll-mt-6 focus-within:z-1"
        >
            <SpecCard
                roomy
                id={ticket.key}
                meta={
                    ticket.status === "sent" && ticket.sent_at
                        ? `sent ${formatDateTime(ticket.sent_at)}`
                        : `updated ${relativeTime(ticket.updated_at)}`
                }
                status={ticket.status}
                step={step}
                selected={selected}
                className={cn(isRejected && "opacity-80")}
                title={
                    <InlineEditText
                        aria-label="ticket title"
                        className="whitespace-normal"
                        value={ticket.title}
                        disabled={!editable}
                        onSave={(title) => patch({ title })}
                    />
                }
                actions={actions}
            >
                {/* Why it stopped, said where the eye lands first */}
                {isRejected && (
                    <p className="border-hairline text-fg-muted text-small rounded-machine border px-3 py-2 font-sans">
                        rejected
                        {rejectedBy && ` by ${rejectedBy}`}
                        {rejection && `, ${formatDateTime(rejection.at)}`}
                        {rejectionReason ? (
                            <>
                                . reason:{" "}
                                <span className="text-fg">
                                    {rejectionReason}
                                </span>
                            </>
                        ) : (
                            rejection && ". no reason was given."
                        )}
                    </p>
                )}

                {/* Routing: what kind, how urgent, who, which team, where to.
                    One row of cells; each change saves as it is made. */}
                {editable ? (
                    <div className="border-hairline -mx-1 grid grid-cols-2 gap-y-1 border-y py-1 font-sans sm:grid-cols-[0.75fr_0.8fr_1.25fr_1fr_1.2fr]">
                        <Dropdown
                            stackedLabel="type"
                            options={ALL_TICKET_TYPES.map((t) => ({
                                label: TICKET_TYPE_LABELS[t],
                                value: t,
                            }))}
                            value={ticket.type}
                            onChange={(value) =>
                                patch({ type: value as Ticket["type"] })
                            }
                        />
                        <Dropdown
                            stackedLabel="priority"
                            options={ALL_TICKET_PRIORITIES.map((p) => ({
                                label: p,
                                value: p,
                            }))}
                            value={ticket.priority}
                            onChange={(value) =>
                                patch({ priority: value as Ticket["priority"] })
                            }
                        />
                        <Dropdown
                            stackedLabel="owner"
                            options={routing.assignees}
                            value={ticket.assignee_id ?? NONE}
                            onChange={(value) =>
                                patch({ assignee_id: toNullable(value) })
                            }
                        />
                        <Dropdown
                            stackedLabel="team"
                            options={routing.teamOptions}
                            value={ticket.team_id ?? NONE}
                            onChange={(value) =>
                                patch({ team_id: toNullable(value) })
                            }
                        />
                        <Dropdown
                            stackedLabel="send to"
                            containerClassName="col-span-2 sm:col-span-1"
                            menuClassName="right-0 left-auto"
                            options={routing.destinations}
                            value={ticket.destination_connection_id ?? NONE}
                            onChange={(value) =>
                                patch({
                                    destination_connection_id:
                                        toNullable(value),
                                })
                            }
                        />
                    </div>
                ) : (
                    <ReadOnlyRouting fields={readOnlyFields} />
                )}

                {/* The spec itself */}
                {editingSpec && editable ? (
                    <TicketSpecEditor
                        ticket={ticket}
                        saving={update.isPending}
                        onCancel={() => setEditingSpec(false)}
                        onSave={(values) => {
                            patch(values);
                            setEditingSpec(false);
                        }}
                    />
                ) : (
                    <TicketSpecView ticket={ticket} />
                )}

                {/* Secondary: how sure booth is, why, and what has happened
                    to the ticket. One quiet row, one panel open at a time. */}
                <div className="space-y-3 font-sans">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                        {isManual ? (
                            <span className="text-fg-faint text-small">
                                added by hand
                            </span>
                        ) : (
                            <ConfidenceMeter
                                value={ticket.confidence ?? 0}
                                threshold={threshold}
                            />
                        )}
                        {!isManual && (
                            <DetailToggle
                                open={panel === "why"}
                                controls={panelId}
                                onClick={() => togglePanel("why")}
                            >
                                why booth chose this
                            </DetailToggle>
                        )}
                        <DetailToggle
                            open={panel === "history"}
                            controls={panelId}
                            onClick={() => togglePanel("history")}
                        >
                            history
                        </DetailToggle>
                        {editable && !editingSpec && (
                            <Button
                                variant="ghost"
                                size="xs"
                                className="ml-auto"
                                onClick={() => setEditingSpec(true)}
                            >
                                edit spec
                            </Button>
                        )}
                    </div>

                    {belowThreshold && threshold !== undefined && undecided && (
                        <p className="text-attention-text text-small">
                            {formatConfidence(ticket.confidence ?? 0)} is below
                            your approval threshold of{" "}
                            {formatConfidence(threshold)}, so it waits for a
                            person.
                        </p>
                    )}

                    {panel && (
                        <div
                            id={panelId}
                            className="border-hairline text-small border-l pl-3.5"
                        >
                            {panel === "why" && (
                                <p className="text-fg-muted measure leading-relaxed">
                                    {ticket.rationale ||
                                        "booth didn't record its reasoning for this draft."}
                                </p>
                            )}
                            {panel === "history" && (
                                <TicketHistory
                                    ticketId={ticket.id}
                                    members={routing.members}
                                />
                            )}
                        </div>
                    )}

                    {ticket.status === "sent" && (
                        <p className="text-fg-muted text-small">
                            {approvedBy && approvedBy === sentBy
                                ? `approved and sent by ${approvedBy}.`
                                : `approved by ${approvedBy || "someone not recorded"}, sent by ${sentBy || "someone not recorded"}.`}
                        </p>
                    )}
                </div>
            </SpecCard>
        </div>
    );
};

export default TicketDraftCard;
