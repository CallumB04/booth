import { useState } from "react";
import type { Ticket } from "../../../api/tickets";
import ActionBar from "../../../components/ActionBar/ActionBar";
import useToast from "../../../components/Toast/useToast";
import {
    canApprove,
    canSend,
    requestProgress,
} from "../../../constants/status";
import { useTicketMutations } from "../../../hooks/queries/useTickets";

interface ReviewActionBarProps {
    tickets: Ticket[];
    canManage: boolean;
}

const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? "" : "s"}`;

// The page's decision, pinned to the bottom: where the tickets stand and the
// one thing to do next. Approving comes first; once something is approved,
// sending becomes the primary action.
const ReviewActionBar = ({ tickets, canManage }: ReviewActionBarProps) => {
    const { toast } = useToast();
    const { approve, send } = useTicketMutations();
    const [working, setWorking] = useState<"approve" | "send" | null>(null);

    const progress = requestProgress(tickets);
    const toApprove = tickets.filter(canApprove);
    const toSend = tickets.filter(canSend);
    const unsendable = progress.approved - toSend.length;

    // nothing left to decide
    if (toApprove.length === 0 && progress.approved === 0) return null;

    // One request per ticket, there is no bulk endpoint. Failures are rolled
    // back one by one and reported together.
    const runAll = async (
        kind: "approve" | "send",
        targets: Ticket[],
        done: string
    ) => {
        setWorking(kind);
        const mutation = kind === "approve" ? approve : send;
        const results = await Promise.allSettled(
            targets.map((ticket) =>
                mutation.mutateAsync({ ticket, silent: true })
            )
        );
        setWorking(null);

        const failed = results.filter((r) => r.status === "rejected").length;
        const succeeded = results.length - failed;
        if (failed === 0) {
            toast({
                title: `${done} ${plural(succeeded, "ticket")}`,
                tone: "success",
            });
        } else {
            toast({
                title: `${done} ${succeeded} of ${results.length}`,
                description: `${plural(failed, "ticket")} couldn't be ${done} and ${failed === 1 ? "was" : "were"} put back. open ${failed === 1 ? "it" : "them"} to try again.`,
                tone: "danger",
            });
        }
    };

    const meta = (
        <span className="tabular-nums">
            {progress.drafts} to review, {progress.approved} approved,{" "}
            {progress.sent} sent
            {progress.rejected > 0 && `, ${progress.rejected} rejected`}
            {unsendable > 0 && (
                <span className="text-attention-text">
                    . {unsendable} approved with nowhere to go
                </span>
            )}
        </span>
    );

    if (!canManage) {
        return (
            <div className="bg-surface/95 border-hairline text-fg-muted text-small sticky bottom-0 z-10 mt-auto border-t backdrop-blur">
                <div className="mx-auto flex w-full max-w-270 flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3 sm:px-8">
                    {meta}
                    <span>an owner or admin approves and sends.</span>
                </div>
            </div>
        );
    }

    const approveAction = {
        label: `approve all (${toApprove.length})`,
        onClick: () => runAll("approve", toApprove, "approved"),
        disabled: toApprove.length === 0 || working !== null,
        loading: working === "approve",
    };
    const sendAction = {
        label: `send approved (${toSend.length})`,
        onClick: () => runAll("send", toSend, "sent"),
        disabled: toSend.length === 0 || working !== null,
        loading: working === "send",
    };

    // sending leads once there is something to send
    const sendLeads = toSend.length > 0;

    return (
        <ActionBar
            className="mt-auto"
            meta={meta}
            primary={sendLeads ? sendAction : approveAction}
            secondary={
                sendLeads
                    ? toApprove.length > 0
                        ? approveAction
                        : undefined
                    : progress.approved > 0
                      ? sendAction
                      : undefined
            }
        />
    );
};

export default ReviewActionBar;
