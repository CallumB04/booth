import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { InboxIcon } from "lucide-react";
import type { RestorableStatus, Ticket } from "../../api/tickets";
import EmptyStateCard from "../../components/EmptyStateCard/EmptyStateCard";
import ErrorState from "../../components/ErrorState/ErrorState";
import KeyHint from "../../components/KeyHint/KeyHint";
import Navigator from "../../components/Navigator/Navigator";
import Page from "../../components/Page/Page";
import Panel from "../../components/Panel/Panel";
import SkeletonRow from "../../components/Skeleton/SkeletonRow";
import useToast from "../../components/Toast/useToast";
import {
    ALL_INBOX_TABS,
    canApprove,
    canEdit,
    inboxTabFilter,
    matchesInboxTab,
    type InboxTab,
} from "../../constants/status";
import type { ListCommand } from "../../hooks/listKeyboard";
import useNavCounts from "../../hooks/queries/useNavCounts";
import {
    useMyRole,
    useOrganisationSettings,
} from "../../hooks/queries/useOrganisationAdmin";
import useRoutingOptions from "../../hooks/queries/useRoutingOptions";
import { useTicketMutations, useTickets } from "../../hooks/queries/useTickets";
import useListKeyboard from "../../hooks/useListKeyboard";
import usePageTitle from "../../hooks/usePageTitle";
import InboxRow, { type InboxRowActions } from "./components/InboxRow";

const TAB_LABELS: Record<InboxTab, string> = {
    needs_review: "needs review",
    drafts: "drafts",
    approved: "approved",
    rejected: "rejected",
};

const EMPTY_COPY: Record<InboxTab, { title: string; description: string }> = {
    needs_review: {
        title: "nothing needs your review",
        description:
            "drafts booth isn't sure enough about, and drafts nobody owns, wait here for a yes or a no. there are none right now.",
    },
    drafts: {
        title: "no drafts",
        description:
            "every ticket that hasn't been approved or rejected yet shows here, whoever owns it.",
    },
    approved: {
        title: "nothing approved and waiting",
        description:
            "approved tickets wait here until they're sent. open one to send it to its destination.",
    },
    rejected: {
        title: "nothing has been rejected",
        description:
            "rejected tickets are kept here so a decision can be looked back on, or undone.",
    },
};

const UNDO_MS = 5000;

// Where undo puts a ticket back: the review queue if that is where it was,
// a draft otherwise
const undoTarget = (ticket: Ticket): RestorableStatus =>
    ticket.status === "needs_review" ? "needs_review" : "draft";

const undoNote = (ticket: Ticket) =>
    `undo puts it back in ${ticket.status === "needs_review" ? "needs review" : "drafts"}.`;

const SHORTCUTS: { keys: string[]; label: string }[] = [
    { keys: ["j"], label: "down" },
    { keys: ["k"], label: "up" },
    { keys: ["a"], label: "approve" },
    { keys: ["r"], label: "reject" },
    { keys: ["e"], label: "reassign" },
    { keys: ["enter"], label: "open" },
];

// The triage queue: every ticket waiting on a person, decided without leaving
// the list. A decision takes effect on screen at once and can be taken back
// for five seconds.
const InboxPage = () => {
    usePageTitle("inbox / booth");

    const navigate = useNavigate();
    const { toast } = useToast();
    const [params, setParams] = useSearchParams();
    const { canManage } = useMyRole();
    const { data: settings } = useOrganisationSettings();
    const routing = useRoutingOptions();
    const counts = useNavCounts();
    const { update, approve, reject, restore } = useTicketMutations();

    const requested = params.get("tab") as InboxTab | null;
    const tab =
        requested && ALL_INBOX_TABS.includes(requested)
            ? requested
            : "needs_review";

    const { data, isPending, error, refetch, isRefetching } = useTickets(
        inboxTabFilter(tab)
    );

    // A decided ticket stops matching its tab the moment the cache is patched,
    // which is what takes the row out of the list before the server answers.
    const tickets = (data ?? []).filter((t) => matchesInboxTab(t, tab));

    // one row at a time can have a menu open: reassign, or the reject prompt
    const [reassignId, setReassignId] = useState<string | null>(null);
    const [rejectId, setRejectId] = useState<string | null>(null);

    const actions: InboxRowActions = {
        open: (ticket) =>
            navigate(`/requests/${ticket.request_id}#ticket-${ticket.id}`),
        approve: (ticket) => {
            approve.mutate(
                { ticket },
                {
                    onSuccess: (approved) =>
                        toast({
                            title: `approved ${ticket.key}`,
                            description: `"${ticket.title}". ${undoNote(ticket)}`,
                            tone: "success",
                            duration: UNDO_MS,
                            action: {
                                label: "undo",
                                onClick: () =>
                                    restore.mutate({
                                        ticket: approved,
                                        to: undoTarget(ticket),
                                    }),
                            },
                        }),
                }
            );
        },
        reject: (ticket, reason) => {
            reject.mutate(
                { ticket, reason },
                {
                    onSuccess: (rejected) =>
                        toast({
                            title: `rejected ${ticket.key}`,
                            description: `"${ticket.title}"${reason ? `, ${reason}` : ""}. ${undoNote(ticket)}`,
                            duration: UNDO_MS,
                            action: {
                                label: "undo",
                                onClick: () =>
                                    restore.mutate({
                                        ticket: rejected,
                                        to: undoTarget(ticket),
                                    }),
                            },
                        }),
                }
            );
        },
        restore: (ticket) => restore.mutate({ ticket }),
        reassign: (ticket, change) => update.mutate({ ticket, body: change }),
    };

    const handleCommand = (command: ListCommand, index: number) => {
        const ticket = tickets[index];
        if (!ticket) return;
        if (command === "open") actions.open(ticket);
        if (command === "approve" && canManage && canApprove(ticket)) {
            actions.approve(ticket);
        }
        // r asks why before it rejects, the same as the button
        if (command === "reject" && canManage && canApprove(ticket)) {
            setReassignId(null);
            setRejectId((current) =>
                current === ticket.id ? null : ticket.id
            );
        }
        if (command === "reassign" && canEdit(ticket)) {
            setRejectId(null);
            setReassignId((current) =>
                current === ticket.id ? null : ticket.id
            );
        }
    };

    const { focusedIndex, setFocusedIndex } = useListKeyboard({
        length: tickets.length,
        onCommand: handleCommand,
    });

    return (
        <Page
            title="inbox"
            navigation={
                <Navigator
                    aria-label="inbox tabs"
                    // on a phone the four tabs share the width evenly
                    className="scrollbar-none w-full overflow-x-auto sm:w-max"
                    options={ALL_INBOX_TABS.map((t) => ({
                        label: TAB_LABELS[t],
                        count:
                            t === "needs_review" && counts.inbox
                                ? counts.inbox
                                : undefined,
                        countVariant: "attention" as const,
                        onClick: () => {
                            setReassignId(null);
                            setRejectId(null);
                            setFocusedIndex(-1);
                            setParams({ tab: t }, { replace: true });
                        },
                    }))}
                    activeLabel={TAB_LABELS[tab]}
                />
            }
            // only where there is a keyboard to use them with
            actionsClassName="hidden xl:flex"
            actions={
                <ul
                    aria-label="keyboard shortcuts"
                    className="text-fg-faint text-meta flex items-center gap-3"
                >
                    {SHORTCUTS.filter(
                        (s) =>
                            canManage ||
                            (s.label !== "approve" && s.label !== "reject")
                    ).map((shortcut) => (
                        <li
                            key={shortcut.label}
                            className="flex items-center gap-1.5"
                        >
                            <KeyHint keys={shortcut.keys} />
                            {shortcut.label}
                        </li>
                    ))}
                </ul>
            }
        >
            {!canManage && (
                <p className="border-hairline bg-surface-sunken text-fg-muted text-small rounded-card border px-4 py-3">
                    you can read the queue and change who a ticket goes to.
                    approving and rejecting are for owners and admins.
                </p>
            )}

            {error && !data ? (
                <ErrorState
                    title="couldn't load the inbox"
                    error={error}
                    onRetry={refetch}
                    retrying={isRefetching}
                />
            ) : isPending ? (
                <Panel>
                    <div role="status" aria-label="loading tickets">
                        {Array.from({ length: 8 }, (_, index) => (
                            <SkeletonRow key={index} />
                        ))}
                    </div>
                </Panel>
            ) : tickets.length === 0 ? (
                <EmptyStateCard
                    icon={<InboxIcon size={20} strokeWidth={1.75} />}
                    title={EMPTY_COPY[tab].title}
                    description={EMPTY_COPY[tab].description}
                />
            ) : (
                <Panel className="overflow-visible">
                    <ul aria-label={`${TAB_LABELS[tab]} tickets`}>
                        {tickets.map((ticket: Ticket, index) => (
                            <InboxRow
                                key={ticket.id}
                                ticket={ticket}
                                focused={index === focusedIndex}
                                reassigning={reassignId === ticket.id}
                                rejecting={rejectId === ticket.id}
                                onToggleReject={(open) => {
                                    setReassignId(null);
                                    setRejectId(open ? ticket.id : null);
                                }}
                                canManage={canManage}
                                threshold={settings?.approval_threshold}
                                members={routing.members}
                                assignees={routing.assignees}
                                teams={routing.teamOptions}
                                actions={actions}
                                onFocus={() => setFocusedIndex(index)}
                                onToggleReassign={(open) => {
                                    setRejectId(null);
                                    setReassignId(open ? ticket.id : null);
                                }}
                            />
                        ))}
                    </ul>
                </Panel>
            )}
        </Page>
    );
};

export default InboxPage;
