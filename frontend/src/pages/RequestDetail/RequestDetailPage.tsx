import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { PlusIcon } from "lucide-react";
import type { Ticket } from "../../api/tickets";
import { toApiError, toUserMessage } from "../../api/errors";
import Button from "../../components/Button/Button";
import ConfirmPopup from "../../components/ConfirmPopup/ConfirmPopup";
import ErrorState from "../../components/ErrorState/ErrorState";
import InlineEditText from "../../components/InlineEditText/InlineEditText";
import LinkButton from "../../components/Button/LinkButton";
import Page from "../../components/Page/Page";
import Skeleton from "../../components/Skeleton/Skeleton";
import SkeletonText from "../../components/Skeleton/SkeletonText";
import StatusTag from "../../components/StatusTag/StatusTag";
import useToast from "../../components/Toast/useToast";
import { AI_DRAFTING_ENABLED } from "../../constants/features";
import { requestSnippet } from "../../constants/status";
import { usePopup } from "../../contexts/PopupContext";
import { useUser } from "../../contexts/UserContext";
import { useConnections } from "../../hooks/queries/useConnections";
import {
    useMembers,
    useMyRole,
    useOrganisationSettings,
} from "../../hooks/queries/useOrganisationAdmin";
import {
    usePostMessage,
    useRequest,
    useRequestDraft,
    useUpdateRequest,
} from "../../hooks/queries/useRequests";
import usePageTitle from "../../hooks/usePageTitle";
import useTranslateSequence from "../../hooks/useTranslateSequence";
import TicketEditorPopup from "../../layout/Popups/TicketEditorPopup";
import DraftingStatusCard from "./components/DraftingStatusCard";
import RequestAskPanel from "./components/RequestAskPanel";
import ReviewActionBar from "./components/ReviewActionBar";
import SentConfirmation from "./components/SentConfirmation";
import TicketDraftCard from "./components/TicketDraftCard";

// One request: what was said on paper on the left, what engineering gets on
// ink on the right, and the review that turns one into the other.
const RequestDetailPage = () => {
    const { requestId = "" } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { toast } = useToast();
    const { pushPopup, popPopup } = usePopup();
    const { user } = useUser();
    const { canManage } = useMyRole();

    const [polling, setPolling] = useState<boolean>(AI_DRAFTING_ENABLED);
    const {
        data: request,
        isPending,
        error,
        refetch,
        isRefetching,
    } = useRequest(requestId, { pollWhileDrafting: polling });

    const { data: settings } = useOrganisationSettings();
    const { data: members } = useMembers();
    const { data: connections } = useConnections();
    const updateRequest = useUpdateRequest(requestId);
    const postMessage = usePostMessage(requestId);
    const draft = useRequestDraft(requestId);

    const displayTitle = request
        ? (request.title ?? requestSnippet(request.raw_input, 70))
        : "request";
    usePageTitle(`${displayTitle} / booth`);

    // The ask-to-spec motion plays once, when drafts arrive on a request that
    // was open with none. Opening a request that already has tickets is still.
    const { stageProps, play } = useTranslateSequence({
        autoplay: false,
        baseDelay: 80,
        stagger: 160,
    });
    const ticketCount = request?.tickets.length;
    const previousCount = useRef<number | undefined>(undefined);
    useEffect(() => {
        if (ticketCount === undefined) return;
        if (previousCount.current === 0 && ticketCount > 0) play();
        previousCount.current = ticketCount;
    }, [ticketCount, play]);

    // Arriving from the inbox with #ticket-<id>: bring that card into view
    const focusedTicketId = location.hash.startsWith("#ticket-")
        ? location.hash.slice("#ticket-".length)
        : undefined;
    const hasLoaded = !!request;
    useEffect(() => {
        if (!hasLoaded || !focusedTicketId) return;
        document
            .getElementById(`ticket-${focusedTicketId}`)
            ?.scrollIntoView({ block: "start" });
    }, [hasLoaded, focusedTicketId]);

    if (error && !request) {
        const missing = toApiError(error).status === 404;
        return (
            <Page title={missing ? "request not found" : "request"}>
                <ErrorState
                    title={
                        missing
                            ? "this request isn't here"
                            : "couldn't load this request"
                    }
                    description={
                        missing
                            ? "it may belong to another organisation, or the link may be wrong. switch organisation from the top of the rail, or go back to the list."
                            : undefined
                    }
                    error={error}
                    onRetry={missing ? undefined : refetch}
                    retrying={isRefetching}
                />
                <LinkButton variant="secondary" to="/requests">
                    back to requests
                </LinkButton>
            </Page>
        );
    }

    if (isPending || !request) {
        return (
            <Page>
                <div
                    role="status"
                    aria-label="loading request"
                    className="space-y-6"
                >
                    <Skeleton className="h-8 w-80 max-w-full" />
                    <div className="grid gap-6 lg:grid-cols-[5fr_7fr]">
                        <div className="border-hairline rounded-card space-y-3 border p-5">
                            <Skeleton className="h-3 w-40" />
                            <SkeletonText lines={4} />
                        </div>
                        <div className="space-y-3">
                            {[0, 1].map((slot) => (
                                <div
                                    key={slot}
                                    className="border-hairline rounded-machine space-y-3 border p-4"
                                >
                                    <Skeleton className="h-3 w-24" />
                                    <Skeleton className="h-4 w-3/5" />
                                    <SkeletonText lines={2} />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </Page>
        );
    }

    const isDiscarded = request.status === "discarded";
    const isSent = request.status === "sent";
    // the requester and owners/admins may rename or discard, as the API allows
    const canEditRequest = canManage || request.requester_id === user?.id;
    const canAddTicket = !isDiscarded && !isSent;

    const openTicketEditor = () =>
        pushPopup(
            <TicketEditorPopup requestId={request.id} closePopup={popPopup} />
        );

    const saveTitle = (title: string) =>
        updateRequest.mutate(
            { title: title || null },
            {
                onError: (err) =>
                    toast({
                        title: "the title wasn't saved",
                        description: toUserMessage(err),
                        tone: "danger",
                    }),
            }
        );

    const confirmDiscard = () =>
        pushPopup(
            <ConfirmPopup
                title="discard this request?"
                description="its tickets stay here as a record but none of them can be sent, and it can't be brought back."
                confirmLabel="discard request"
                danger
                closePopup={popPopup}
                onConfirm={async () => {
                    try {
                        await updateRequest.mutateAsync({
                            status: "discarded",
                        });
                    } catch (err) {
                        toast({
                            title: "the request wasn't discarded",
                            description: toUserMessage(err),
                            tone: "danger",
                        });
                        throw err; // keeps the popup open to try again
                    }
                    toast({ title: "request discarded" });
                    navigate("/requests");
                }}
            />
        );

    const draftAgain = () =>
        draft.mutate(undefined, {
            onSuccess: () => {
                setPolling(true);
                toast({ title: "asked booth to draft again" });
            },
            onError: (err) =>
                toast({
                    title: "couldn't ask booth to draft",
                    description: toUserMessage(err),
                    tone: "danger",
                }),
        });

    // A revision is a message on the thread naming the ticket. With no
    // drafting service connected it is saved and waits, and the toast says so.
    const revise = async (ticket: Ticket, note: string) => {
        try {
            await postMessage.mutateAsync(`revise "${ticket.title}": ${note}`);
        } catch (err) {
            toast({
                title: "your note wasn't saved",
                description: toUserMessage(err),
                tone: "danger",
            });
            throw err;
        }
        toast({
            title: "added to the thread",
            description: AI_DRAFTING_ENABLED
                ? "booth will take it into account when it drafts again."
                : "replies aren't connected yet, so nothing will change on its own. edit the spec directly in the meantime.",
        });
    };

    const showDrafting =
        request.status === "drafting" && request.tickets.length === 0;

    return (
        <>
            <Page
                title={
                    <InlineEditText
                        aria-label="request title"
                        className="normal-case"
                        // untitled requests are headed by the ask itself
                        value={
                            request.title ??
                            requestSnippet(request.raw_input, 70)
                        }
                        disabled={!canEditRequest || isDiscarded}
                        allowEmpty
                        onSave={saveTitle}
                    />
                }
                navigation={
                    <>
                        <StatusTag status={request.status} />
                        {request.tickets.length > 0 && (
                            <span className="text-fg-muted text-small tabular-nums">
                                {request.tickets.length}{" "}
                                {request.tickets.length === 1
                                    ? "ticket"
                                    : "tickets"}
                            </span>
                        )}
                    </>
                }
                actions={
                    <>
                        {AI_DRAFTING_ENABLED && canAddTicket && (
                            <Button
                                variant="ghost"
                                size="sm"
                                loading={draft.isPending}
                                onClick={draftAgain}
                            >
                                ask booth to draft again
                            </Button>
                        )}
                        {canEditRequest && !isDiscarded && !isSent && (
                            <Button
                                variant="danger-ghost"
                                size="sm"
                                onClick={confirmDiscard}
                            >
                                discard request
                            </Button>
                        )}
                    </>
                }
            >
                {isDiscarded && (
                    <p className="border-hairline bg-surface-sunken text-fg-muted text-small rounded-card border px-4 py-3">
                        this request was discarded. it's kept as a record, and
                        nothing on it can be changed or sent.
                    </p>
                )}

                <div
                    {...stageProps}
                    className="grid gap-x-6 gap-y-8 lg:grid-cols-[5fr_auto_7fr]"
                >
                    <RequestAskPanel request={request} />

                    {/* The seam between what was said and what gets built */}
                    <div
                        aria-hidden="true"
                        className="relative hidden justify-center lg:flex"
                    >
                        <span className="bg-hairline h-full w-px" />
                        <span
                            data-seam-dot=""
                            className="rounded-pill ring-paper absolute top-12 size-1.5 ring-4"
                        />
                    </div>

                    <section
                        aria-labelledby="spec-heading"
                        className="min-w-0 space-y-3"
                    >
                        <div className="flex items-center justify-between gap-4">
                            <h2
                                id="spec-heading"
                                className="text-fg-muted text-small"
                            >
                                what engineering gets
                            </h2>
                            {canAddTicket && !showDrafting && (
                                <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={openTicketEditor}
                                >
                                    <PlusIcon size={13} />
                                    add ticket
                                </Button>
                            )}
                        </div>

                        {isSent && (
                            <SentConfirmation
                                tickets={request.tickets}
                                connections={connections ?? []}
                                members={members ?? []}
                            />
                        )}

                        {showDrafting && (
                            <DraftingStatusCard
                                requestId={request.id}
                                onAddTicket={openTicketEditor}
                                onStopPolling={() => setPolling(false)}
                            />
                        )}

                        {!showDrafting && request.tickets.length === 0 && (
                            <p className="border-hairline-strong text-fg-muted text-small rounded-card border border-dashed p-5">
                                {isDiscarded
                                    ? "no tickets were drafted from this request."
                                    : "no tickets on this request yet."}
                            </p>
                        )}

                        {request.tickets.map((ticket, index) => (
                            <TicketDraftCard
                                key={ticket.id}
                                ticket={ticket}
                                step={index}
                                threshold={settings?.approval_threshold}
                                canManage={canManage}
                                locked={isDiscarded}
                                selected={ticket.id === focusedTicketId}
                                onRevise={isDiscarded ? undefined : revise}
                            />
                        ))}
                    </section>
                </div>
            </Page>

            {!isDiscarded && (
                <ReviewActionBar
                    tickets={request.tickets}
                    canManage={canManage}
                />
            )}
        </>
    );
};

export default RequestDetailPage;
