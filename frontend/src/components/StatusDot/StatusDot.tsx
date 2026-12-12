import { cn } from "../../util/cn";
import { TONE_CLASSES, type StatusTone } from "../../constants/status";

interface StatusDotProps {
    className?: string;
    tone: StatusTone; // from toneOf(status)
}

// The marker in front of a status. A hollow ring for anything still open, a
// solid dot for everything else.
const StatusDot = ({ className, tone }: StatusDotProps) => {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "rounded-pill block size-1.5 shrink-0",
                TONE_CLASSES[tone].dot,
                className
            )}
        />
    );
};

export default StatusDot;
