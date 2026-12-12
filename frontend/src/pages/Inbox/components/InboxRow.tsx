import { useEffect, useRef } from "react";
import type { OrganisationMember } from "../../../api/organisations";
import type { Ticket } from "../../../api/tickets";
import Button from "../../../components/Button/Button";
import Dropdown, {
    type DropdownOption,
} from "../../../components/Dropdown/Dropdown";
import Popout from "../../../components/Popout/Popout";
import PriorityTag from "../../../components/PriorityTag/PriorityTag";
import {
    TICKET_TYPE_LABELS,
    canApprove,
    canEdit,
    canRestore,
    formatConfidence,
    isBelowThreshold,
} from "../../../constants/status";
import { NONE } from "../../../hooks/queries/useRoutingOptions";
import useClickOutside from "../../../hooks/useClickOutside";
import { cn } from "../../../util/cn";
import { relativeTime } from "../../../util/date";
import { nameOfMember } from "../../../util/people";
import RejectControl from "../../../components/RejectControl/RejectControl";
import TicketRef from "../../../components/TicketRef/TicketRef";

export type InboxRowActions = {
    open: (ticket: Ticket) => void;
    approve: (ticket: Ticket) => void;
    reject: (ticket: Ticket, reason?: string) => void;
    restore: (ticket: Ticket) => void;
    reassign: (
        ticket: Ticket,
        change: { assignee_id?: string | null; team_id?: string | null }
    ) => void;
};

interface InboxRowProps {
    ticket: Ticket;
    focused: boolean; // the row j and k have landed on
    reassigning: boolean; // its reassign menu is open
    rejecting: boolean; // its reject prompt is open
    canManage: boolean;
    threshold: number | undefined;
    members: OrganisationMember[];
    assignees: DropdownOption[];
    teams: DropdownOption[];
    actions: InboxRowActions;
    onFocus: () => void;
    onToggleReassign: (open: boolean) => void;
    onToggleReject: (open: boolean) => void;
}

// One ticket waiting in the queue. The row opens the ticket; the cluster on
// the right decides it without leaving the list. The cluster is always there
// on touch screens and appears on hover or focus where there is a pointer.
// below lg the cluster is always showing and is pressed with a thumb
const TOUCH = "max-lg:h-10 max-lg:px-3.5 max-lg:text-small";

const InboxRow = ({
    ticket,
    focused,
    reassigning,
    rejecting,
    canManage,
    threshold,
    members,
    assignees,
    teams,
    actions,
    onFocus,
    onToggleReassign,
    onToggleReject,
}: InboxRowProps) => {
    const rowRef = useRef<HTMLLIElement>(null);
    const clusterRef = useRef<HTMLDivElement>(null);
    useClickOutside(clusterRef, () => {
        if (reassigning) onToggleReassign(false);
    });

    // keep the keyboard's row on screen as it moves
    useEffect(() => {
        if (focused) rowRef.current?.scrollIntoView({ block: "nearest" });
    }, [focused]);

    const owner = nameOfMember(members, ticket.assignee_id);
    const low = threshold !== undefined && isBelowThreshold(ticket, threshold);

    return (
        <li
            ref={rowRef}
            data-focused={focused || undefined}
            className={cn(
                "group border-b-hairline first:rounded-t-card last:rounded-b-card relative flex flex-col gap-x-3.5 gap-y-2 overflow-visible border-b px-4 py-3 transition-colors duration-(--dur-instant) last:border-b-0 lg:flex-row lg:items-center",
                // the row with a menu open sits above the rows after it
                (reassigning || rejecting) && "z-1",
                focused && "bg-surface-hover"
            )}
        >
            {/* marks the row the keyboard is on */}
            {focused && (
                <span
                    aria-hidden="true"
                    className="bg-forest absolute inset-y-0 left-0 w-0.5"
                />
            )}

            <button
                type="button"
                onClick={() => actions.open(ticket)}
                onFocus={onFocus}
                className="rounded-control flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
            >
                <span className="min-w-0 flex-1 space-y-0.5">
                    <span
                        className="text-fg text-body line-clamp-2 font-medium lg:line-clamp-1"
                        title={ticket.title}
                    >
                        {ticket.title}
                    </span>
                    <span className="text-fg-muted text-small flex min-w-0 items-center gap-2">
                        <TicketRef ticket={ticket} />
                        <span className="truncate">
                            {TICKET_TYPE_LABELS[ticket.type]},{" "}
                            {owner ? `owned by ${owner}` : "nobody owns it yet"}
                            {ticket.status === "rejected" &&
                                ticket.rejection_reason &&
                                `, rejected: ${ticket.rejection_reason}`}
                        </span>
                    </span>
                </span>

                {/* the facts step aside while the actions are showing */}
                <span
                    className={cn(
                        "hidden shrink-0 items-center gap-3.5 sm:flex lg:group-focus-within:invisible lg:group-hover:invisible",
                        (focused || reassigning || rejecting) && "lg:invisible"
                    )}
                >
                    <PriorityTag
                        priority={ticket.priority}
                        className="hidden shrink-0 md:flex"
                    />
                    <span
                        className={cn(
                            "text-meta hidden w-10 shrink-0 text-right font-sans tabular-nums sm:block",
                            low ? "text-attention-text" : "text-fg-muted"
                        )}
                        title={
                            ticket.confidence === null
                                ? "added by hand"
                                : low
                                  ? "booth's confidence, below your approval threshold"
                                  : "booth's confidence"
                        }
                    >
                        {ticket.confidence === null
                            ? "hand"
                            : formatConfidence(ticket.confidence)}
                    </span>
                    <time
                        dateTime={ticket.updated_at}
                        className="text-fg-faint text-small hidden w-18 shrink-0 text-right sm:block"
                    >
                        {relativeTime(ticket.updated_at)}
                    </time>
                </span>
            </button>

            <div
                ref={clusterRef}
                className={cn(
                    // On a phone the cluster is a row of its own under the
                    // title. From lg it lies over the end of the row and
                    // shows on hover or focus, so the columns beneath run to
                    // the edge and nothing is held empty for it.
                    "lg:rounded-control flex shrink-0 items-center gap-1 transition-opacity duration-(--dur-instant) max-lg:relative lg:absolute lg:inset-y-1.5 lg:right-1.5 lg:pr-1.5 lg:pl-4 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100",
                    focused ? "lg:bg-surface-hover" : "lg:bg-surface",
                    (focused || reassigning || rejecting) && "lg:opacity-100"
                )}
                onKeyDown={(event) => {
                    if (event.key === "Escape" && reassigning) {
                        event.stopPropagation();
                        onToggleReassign(false);
                    }
                }}
            >
                {canManage && canApprove(ticket) && (
                    <>
                        <Button
                            variant="secondary"
                            size="xs"
                            className={TOUCH}
                            onClick={() => actions.approve(ticket)}
                        >
                            approve
                        </Button>
                        <RejectControl
                            size="xs"
                            buttonClassName={TOUCH}
                            align="left"
                            open={rejecting}
                            onOpenChange={onToggleReject}
                            onReject={(reason) =>
                                actions.reject(ticket, reason)
                            }
                        />
                    </>
                )}
                {canManage && canRestore(ticket) && (
                    <Button
                        variant="secondary"
                        size="xs"
                        className={TOUCH}
                        onClick={() => actions.restore(ticket)}
                    >
                        restore to draft
                    </Button>
                )}
                {canEdit(ticket) && (
                    <Button
                        variant="ghost"
                        size="xs"
                        className={TOUCH}
                        onClick={() => onToggleReassign(!reassigning)}
                    >
                        reassign
                    </Button>
                )}

                {reassigning && (
                    <Popout
                        xPos="left"
                        yPos="bottom"
                        title="who it goes to"
                        className="w-64 overflow-visible"
                        contentClassName="gap-3 p-3 pt-1.5"
                    >
                        <Dropdown
                            label="owner"
                            options={assignees}
                            value={ticket.assignee_id ?? NONE}
                            onChange={(value) =>
                                actions.reassign(ticket, {
                                    assignee_id: value === NONE ? null : value,
                                })
                            }
                        />
                        <Dropdown
                            label="team"
                            options={teams}
                            value={ticket.team_id ?? NONE}
                            onChange={(value) =>
                                actions.reassign(ticket, {
                                    team_id: value === NONE ? null : value,
                                })
                            }
                        />
                    </Popout>
                )}
            </div>
        </li>
    );
};

export default InboxRow;
