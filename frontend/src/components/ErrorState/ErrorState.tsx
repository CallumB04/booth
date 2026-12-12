import { RotateCwIcon } from "lucide-react";
import { cn } from "../../util/cn";
import { toUserMessage } from "../../api/errors";
import Button from "../Button/Button";

interface ErrorStateProps {
    className?: string;
    title: string; // what could not be done, e.g. "couldn't load requests"
    error?: unknown; // turned into a sentence on what to do about it
    description?: string; // used instead of the error's own message
    onRetry?: () => void;
    retrying?: boolean;
}

// What a page or panel shows when its data could not be fetched: what
// happened, what to do, and a way to try again.
const ErrorState = ({
    className,
    title,
    error,
    description,
    onRetry,
    retrying,
}: ErrorStateProps) => {
    return (
        <div
            role="alert"
            className={cn(
                "border-danger-text/25 bg-danger-tint rounded-card flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-3 border p-5",
                className
            )}
        >
            <div className="min-w-0 space-y-1">
                <p className="text-fg text-body font-medium lowercase">
                    {title}
                </p>
                <p className="text-fg-muted text-small measure">
                    {description ?? toUserMessage(error)}
                </p>
            </div>
            {onRetry && (
                <Button
                    variant="secondary"
                    size="sm"
                    loading={retrying}
                    onClick={onRetry}
                >
                    {!retrying && <RotateCwIcon size={14} />}
                    try again
                </Button>
            )}
        </div>
    );
};

export default ErrorState;
