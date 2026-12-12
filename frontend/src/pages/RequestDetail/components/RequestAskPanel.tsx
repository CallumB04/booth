import { useState, type FormEvent, type KeyboardEvent } from "react";
import type { RequestDetail, RequestMessage } from "../../../api/requests";
import { toUserMessage } from "../../../api/errors";
import AskCard from "../../../components/AskCard/AskCard";
import Button from "../../../components/Button/Button";
import ClickableText from "../../../components/Text/ClickableText";
import KeyHint from "../../../components/KeyHint/KeyHint";
import Textarea from "../../../components/Textarea/Textarea";
import useToast from "../../../components/Toast/useToast";
import { AI_DRAFTING_ENABLED } from "../../../constants/features";
import { usePostMessage } from "../../../hooks/queries/useRequests";
import { cn } from "../../../util/cn";
import { relativeTime } from "../../../util/date";
import { fullName } from "../../../util/people";

interface RequestAskPanelProps {
    request: RequestDetail;
}

// Past this the ask is folded, a transcript can run to thousands of lines
const FOLD_AT = 900;

const ROLE_LABELS: Record<RequestMessage["role"], string> = {
    user: "requester",
    booth: "booth",
    system: "note",
};

// The human side of the page: what was asked, exactly as it was said, and
// anything said about it since.
const RequestAskPanel = ({ request }: RequestAskPanelProps) => {
    const { toast } = useToast();
    const postMessage = usePostMessage(request.id);

    const [expanded, setExpanded] = useState<boolean>(false);
    const [message, setMessage] = useState<string>("");

    const raw = request.raw_input;
    const isLong = raw.length > FOLD_AT;
    const shown =
        isLong && !expanded ? raw.slice(0, FOLD_AT).trimEnd() + "..." : raw;

    const requesterName = fullName(request.requester);

    // in a chat the first message is the ask itself, already shown above
    const thread =
        request.mode === "chat" &&
        request.messages[0]?.role === "user" &&
        request.messages[0].content === raw
            ? request.messages.slice(1)
            : request.messages;

    const canReply = request.mode === "chat" && request.status !== "discarded";

    const send = () => {
        const content = message.trim();
        if (!content || postMessage.isPending) return;
        setMessage("");
        postMessage.mutate(content, {
            onError: (error) => {
                setMessage(content); // hand the words back
                toast({
                    title: "your message wasn't saved",
                    description: `it's back in the box. ${toUserMessage(error)}`,
                    tone: "danger",
                });
            },
        });
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        send();
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            send();
        }
    };

    return (
        <section
            aria-labelledby="ask-heading"
            // stays in view at lg while the tickets scroll past it; a long
            // ask scrolls inside its own column rather than running away
            className="min-w-0 space-y-3 lg:sticky lg:top-6 lg:max-h-[calc(100vh-var(--topbar-height)-7.5rem)] lg:self-start lg:overflow-y-auto"
        >
            <h2 id="ask-heading" className="text-fg-muted text-small">
                what was said
            </h2>

            <AskCard
                className="bg-surface"
                author={requesterName || undefined}
                source={
                    request.source === "web" && request.mode !== "quick"
                        ? request.mode
                        : request.source
                }
                time={relativeTime(request.created_at)}
                footer={
                    isLong && (
                        <ClickableText onClick={() => setExpanded((v) => !v)}>
                            {expanded
                                ? "show less"
                                : `show all ${raw.length.toLocaleString()} characters`}
                        </ClickableText>
                    )
                }
            >
                {shown}
            </AskCard>

            {(thread.length > 0 || canReply) && (
                <div className="space-y-3 pt-2">
                    <h3 className="text-fg-muted text-small">
                        {thread.length > 0 ? "said since" : "add to it"}
                    </h3>

                    {thread.length > 0 && (
                        <ol className="space-y-2.5">
                            {thread.map((m) => (
                                <li
                                    key={m.id}
                                    className={cn(
                                        "border-hairline rounded-card space-y-1 border px-4 py-3",
                                        m.role === "user"
                                            ? "bg-surface"
                                            : "bg-surface-sunken",
                                        // still on its way to the server
                                        m.id.startsWith("pending-") &&
                                            "opacity-60"
                                    )}
                                >
                                    <p className="text-fg-faint text-meta">
                                        {m.role === "user"
                                            ? requesterName || ROLE_LABELS.user
                                            : ROLE_LABELS[m.role]}
                                        , {relativeTime(m.created_at)}
                                    </p>
                                    <p className="text-fg text-body whitespace-pre-line">
                                        {m.content}
                                    </p>
                                </li>
                            ))}
                        </ol>
                    )}

                    {canReply && (
                        <form onSubmit={handleSubmit} className="space-y-2">
                            <Textarea
                                aria-label="add to this request"
                                placeholder="add a detail, or answer a question"
                                rows={3}
                                value={message}
                                onChange={setMessage}
                                onKeyDown={handleKeyDown}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                <p className="text-fg-faint text-small max-w-[40ch]">
                                    {AI_DRAFTING_ENABLED
                                        ? "booth reads what you add before it drafts again."
                                        : "replies aren't connected yet. your messages are saved to this request."}
                                </p>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    type="submit"
                                    disabled={!message.trim()}
                                >
                                    add message
                                    <KeyHint
                                        keys={["mod", "enter"]}
                                        className="hidden sm:inline-flex"
                                    />
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            )}
        </section>
    );
};

export default RequestAskPanel;
