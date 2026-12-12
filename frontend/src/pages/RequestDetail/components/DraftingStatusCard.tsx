import { useEffect, useState } from "react";
import { toUserMessage } from "../../../api/errors";
import Button from "../../../components/Button/Button";
import Skeleton from "../../../components/Skeleton/Skeleton";
import useToast from "../../../components/Toast/useToast";
import { AI_DRAFTING_ENABLED } from "../../../constants/features";
import { useRequestDraft } from "../../../hooks/queries/useRequests";

interface DraftingStatusCardProps {
    requestId: string;
    onAddTicket: () => void;
    onStopPolling: () => void; // waited long enough, stop asking
}

// How long the page keeps checking for drafts before saying so
const PATIENCE_MS = 2 * 60 * 1000;

// What the ticket column shows while a request has no tickets. It says only
// what is true. With no drafting service connected it says exactly that and
// offers the way forward that does work: writing a ticket by hand. With one
// connected, it waits, and admits it when the wait has gone on too long.
const DraftingStatusCard = ({
    requestId,
    onAddTicket,
    onStopPolling,
}: DraftingStatusCardProps) => {
    const { toast } = useToast();
    const draft = useRequestDraft(requestId);
    const [overdue, setOverdue] = useState<boolean>(false);

    useEffect(() => {
        if (!AI_DRAFTING_ENABLED) return;
        const timer = window.setTimeout(() => {
            setOverdue(true);
            onStopPolling();
        }, PATIENCE_MS);
        return () => window.clearTimeout(timer);
        // one timer for the life of the card
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const draftAgain = () =>
        draft.mutate(undefined, {
            onSuccess: () =>
                toast({
                    title: "asked booth to draft again",
                    description: "drafts will appear here when they're ready.",
                }),
            onError: (error) =>
                toast({
                    title: "couldn't ask booth to draft",
                    description: toUserMessage(error),
                    tone: "danger",
                }),
        });

    if (!AI_DRAFTING_ENABLED) {
        return (
            <div className="border-hairline-strong rounded-card space-y-4 border border-dashed p-5">
                <div className="space-y-1.5">
                    <p className="text-fg text-body font-medium">
                        drafting isn't connected in this environment
                    </p>
                    <p className="text-fg-muted text-small measure">
                        booth received this request and stored it. once a
                        drafting service is wired up, tickets will appear here
                        on their own. until then, add ticket by hand to walk it
                        through review and sending.
                    </p>
                </div>
                <Button variant="primary" onClick={onAddTicket}>
                    add ticket by hand
                </Button>
            </div>
        );
    }

    if (overdue) {
        return (
            <div className="border-hairline-strong rounded-card space-y-4 border border-dashed p-5">
                <div className="space-y-1.5">
                    <p className="text-fg text-body font-medium">
                        this is taking longer than it should
                    </p>
                    <p className="text-fg-muted text-small measure">
                        no drafts have arrived after two minutes, so this page
                        has stopped checking. ask booth to try again, or add a
                        ticket by hand.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        variant="primary"
                        loading={draft.isPending}
                        onClick={draftAgain}
                    >
                        ask booth to draft again
                    </Button>
                    <Button variant="secondary" onClick={onAddTicket}>
                        add ticket by hand
                    </Button>
                </div>
            </div>
        );
    }

    // Waiting on a real service: the outline of what is coming, no theatre
    return (
        <div role="status" className="space-y-3">
            <p className="text-fg-muted text-small">
                booth is drafting. this page checks every few seconds.
            </p>
            {[0, 1].map((slot) => (
                <div
                    key={slot}
                    className="border-hairline rounded-machine space-y-3 border border-dashed p-4"
                >
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-4 w-3/5" />
                    <Skeleton className="h-3 w-4/5" />
                </div>
            ))}
        </div>
    );
};

export default DraftingStatusCard;
