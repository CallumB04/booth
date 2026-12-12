import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface ChipProps {
    className?: string;
    children: ReactNode;
    selected?: boolean;
    disabled?: boolean;
    onClick?: () => void;
}

// Compact filter pill, used in rows to narrow down a list
const Chip = ({
    className,
    children,
    selected,
    disabled,
    onClick,
}: ChipProps) => {
    return (
        <button
            type="button"
            disabled={disabled}
            aria-pressed={selected ?? false}
            onClick={onClick}
            className={cn(
                "rounded-pill text-small flex h-8 w-max items-center gap-1.5 border px-3 lowercase transition-colors duration-(--dur-instant) select-none",
                selected
                    ? "bg-ink border-ink text-fg-on-ink"
                    : "border-control-border text-fg-muted hover:border-control-border-hover hover:text-fg bg-transparent",
                disabled
                    ? "border-control-disabled-border bg-control-disabled-bg text-fg-disabled hover:border-control-disabled-border hover:text-fg-disabled cursor-not-allowed"
                    : "cursor-pointer",
                className
            )}
        >
            {children}
        </button>
    );
};

export default Chip;
