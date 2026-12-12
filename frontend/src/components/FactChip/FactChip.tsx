import { cn } from "../../util/cn";

interface FactChipProps {
    className?: string;
    label: string;
    value: string;
}

// Inline key/value pair, e.g. "via slack"
const FactChip = ({ className, label, value }: FactChipProps) => {
    return (
        <div
            className={cn(
                "border-hairline rounded-control text-meta flex h-6 w-max items-center gap-1.5 border px-2 lowercase",
                className
            )}
        >
            <span className="text-fg-faint">{label}</span>
            <span className="text-fg-muted">{value}</span>
        </div>
    );
};

export default FactChip;
