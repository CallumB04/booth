import { cn } from "../../util/cn";

interface ProgressBarProps {
    className?: string;
    barClassName?: string; // classes for the filled portion of the track
    targetValue: number;
    targetLabel?: string;
    currentValue: number;
    currentLabel?: string;
}

const ProgressBar = ({
    className,
    barClassName,
    targetValue,
    targetLabel,
    currentValue,
    currentLabel,
}: ProgressBarProps) => {
    const percent =
        targetValue > 0 ? Math.min((currentValue / targetValue) * 100, 100) : 0;

    return (
        <div className={cn("flex w-full flex-col gap-1.5", className)}>
            {/* Labels */}
            {(currentLabel || targetLabel) && (
                <div className="flex items-baseline justify-between gap-3">
                    <span className="text-fg-muted text-small lowercase">
                        {currentLabel}
                    </span>
                    <span className="text-fg-muted text-meta lowercase tabular-nums">
                        {targetLabel}
                    </span>
                </div>
            )}
            {/* Track */}
            <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={targetValue}
                aria-valuenow={Math.min(currentValue, targetValue)}
                aria-label={currentLabel}
                className="bg-hairline rounded-pill h-1 w-full overflow-hidden"
            >
                <div
                    className={cn(
                        "bg-forest rounded-pill h-full transition-[width] duration-(--dur-standard) ease-out",
                        barClassName
                    )}
                    style={{ width: `${percent}%` }}
                />
            </div>
        </div>
    );
};

export default ProgressBar;
