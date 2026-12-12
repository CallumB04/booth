import type { ReactNode } from "react";
import { cn } from "../../util/cn";

type CountBadgeVariant = "neutral" | "attention";

interface CountBadgeProps {
    className?: string;
    children: ReactNode;
    variant?: CountBadgeVariant;
}

// Small count beside a heading or a nav item. "attention" is amber and is
// only for things waiting on a human, counts are never green.
const CountBadge = ({
    className,
    children,
    variant = "neutral",
}: CountBadgeProps) => {
    return (
        <span
            className={cn(
                "rounded-pill text-meta flex h-4.5 min-w-5 items-center justify-center px-1.5 font-medium tabular-nums",
                variant === "neutral" && "bg-surface-hover text-fg-muted",
                variant === "attention" &&
                    "bg-attention-tint text-attention-text",
                className
            )}
        >
            {children}
        </span>
    );
};

export default CountBadge;
