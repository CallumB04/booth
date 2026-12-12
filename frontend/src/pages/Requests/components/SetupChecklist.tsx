import { CheckIcon } from "lucide-react";
import { cn } from "../../../util/cn";
import { toUserMessage } from "../../../api/errors";
import Button from "../../../components/Button/Button";
import LinkButton from "../../../components/Button/LinkButton";
import ProgressBar from "../../../components/ProgressBar/ProgressBar";
import useToast from "../../../components/Toast/useToast";
import { useUpdateSettings } from "../../../hooks/queries/useOrganisationAdmin";
import type { SetupProgress } from "../setupChecklist";

interface SetupChecklistProps {
    progress: SetupProgress;
}

// The four things between an empty organisation and a working one. Stays at
// the top of requests until all four are done or it is put away. Only the
// first thing still to do gets the filled button.
const SetupChecklist = ({ progress }: SetupChecklistProps) => {
    const { toast } = useToast();
    const updateSettings = useUpdateSettings();

    const dismiss = () =>
        updateSettings.mutate(
            { onboarding_dismissed: true },
            {
                onError: (error) =>
                    toast({
                        title: "couldn't put the checklist away",
                        description: toUserMessage(error),
                        tone: "danger",
                    }),
            }
        );

    return (
        <section
            aria-label="setting up booth"
            className="border-hairline bg-surface rounded-card overflow-hidden border"
        >
            <div className="border-hairline flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b px-4 py-3.5">
                <div className="min-w-0">
                    <h2 className="text-fg text-body font-medium">
                        finish setting up
                    </h2>
                    <p className="text-fg-muted text-small">
                        {progress.done} of {progress.total} done
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    <ProgressBar
                        className="w-32"
                        targetValue={progress.total}
                        currentValue={progress.done}
                    />
                    <Button
                        variant="ghost"
                        size="sm"
                        loading={updateSettings.isPending}
                        onClick={dismiss}
                    >
                        hide
                    </Button>
                </div>
            </div>

            <ol>
                {progress.items.map((item) => {
                    const isNext = item.key === progress.next?.key;
                    return (
                        <li
                            key={item.key}
                            className="border-hairline flex items-center gap-3.5 border-b px-4 py-3 last:border-b-0"
                        >
                            <span
                                aria-hidden="true"
                                className={cn(
                                    "rounded-pill flex size-5 shrink-0 items-center justify-center border",
                                    item.done
                                        ? "border-brand bg-brand text-surface"
                                        : "border-hairline-strong"
                                )}
                            >
                                {item.done && (
                                    <CheckIcon size={12} strokeWidth={3} />
                                )}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span
                                    className={cn(
                                        "text-body block",
                                        item.done
                                            ? "text-fg-muted"
                                            : "text-fg font-medium"
                                    )}
                                >
                                    {item.label}
                                    {item.done && (
                                        <span className="sr-only">, done</span>
                                    )}
                                </span>
                                {!item.done && (
                                    <span className="text-fg-muted text-small block">
                                        {item.detail}
                                    </span>
                                )}
                            </span>
                            {!item.done && (
                                <LinkButton
                                    variant={isNext ? "primary" : "secondary"}
                                    size="sm"
                                    to={item.to}
                                >
                                    {item.label}
                                </LinkButton>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
};

export default SetupChecklist;
