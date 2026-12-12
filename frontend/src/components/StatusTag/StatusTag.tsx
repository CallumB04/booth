import { cn } from "../../util/cn";
import StatusDot from "../StatusDot/StatusDot";
import {
    statusLabel,
    toneOf,
    TONE_CLASSES,
    type AnyStatus,
} from "../../constants/status";

interface StatusTagProps {
    className?: string;
    status: AnyStatus; // a ticket, request or connection status
    label?: string; // overrides the status word, e.g. "not connected"
}

// Status as a dot and its label. Tickets, requests and connections all draw
// from the same five tones, see constants/status.ts.
const StatusTag = ({ className, status, label }: StatusTagProps) => {
    const tone = toneOf(status);

    return (
        <span
            className={cn(
                "rounded-control text-small flex h-6 w-max items-center gap-1.5 border px-2 font-sans whitespace-nowrap lowercase",
                TONE_CLASSES[tone].text,
                TONE_CLASSES[tone].fill,
                className
            )}
        >
            <StatusDot tone={tone} />
            {label ?? statusLabel(status)}
        </span>
    );
};

export default StatusTag;
