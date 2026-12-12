import { cn } from "../../util/cn";
import { formatConfidence } from "../../constants/status";

interface ConfidenceMeterProps {
    className?: string;
    value: number; // 0..1
    label?: string;
    threshold?: number; // below this the bar turns amber, it needs a human
}

// How sure booth is about a draft: a percentage and a short bar. The fill
// carries data-fill, so inside a translate stage it draws itself in.
const ConfidenceMeter = ({
    className,
    value,
    label = "confidence",
    threshold = 0.6,
}: ConfidenceMeterProps) => {
    const clamped = Math.min(Math.max(value, 0), 1);
    const isLow = clamped < threshold;

    return (
        <span
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={1}
            aria-valuenow={clamped}
            aria-valuetext={formatConfidence(clamped)}
            className={cn("inline-flex items-center gap-2", className)}
        >
            <span className="text-fg-faint text-meta font-sans">{label}</span>
            <span
                className={cn(
                    "text-meta font-sans tabular-nums",
                    isLow ? "text-attention-text" : "text-fg"
                )}
            >
                {formatConfidence(clamped)}
            </span>
            <span className="bg-hairline-strong rounded-pill block h-0.75 w-12 overflow-hidden">
                <span
                    className="block h-full"
                    style={{ width: `${clamped * 100}%` }}
                >
                    <span
                        data-fill
                        className={cn(
                            "rounded-pill block size-full",
                            isLow ? "bg-attention" : "bg-brand"
                        )}
                    />
                </span>
            </span>
        </span>
    );
};

export default ConfidenceMeter;
