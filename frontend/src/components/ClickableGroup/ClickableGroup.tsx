import type { MouseEvent, ReactNode } from "react";
import { cn } from "../../util/cn";

interface ClickableGroupProps {
    className?: string;
    children: ReactNode;
    title?: string;
    onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
}

// Icon-sized hit area for row actions. Give it a title when the contents are
// only an icon, it doubles as the accessible name.
const ClickableGroup = ({
    className,
    children,
    title,
    onClick,
}: ClickableGroupProps) => {
    return (
        <button
            type="button"
            className={cn(
                "hover:bg-surface-hover text-fg-muted hover:text-fg rounded-control flex w-max cursor-pointer items-center gap-2 p-1.5 transition-colors duration-(--dur-instant)",
                className
            )}
            onClick={(e) => {
                e.stopPropagation();
                if (onClick) onClick(e);
            }}
            title={title}
            aria-label={title}
        >
            {children}
        </button>
    );
};

export default ClickableGroup;
