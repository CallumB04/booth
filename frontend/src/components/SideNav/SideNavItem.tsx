import { cn } from "../../util/cn";
import type { SideNavOption } from "./SideNav";

interface SideNavItemProps {
    option: SideNavOption;
    active?: boolean;
    onClick?: () => void;
}

const SideNavItem = ({ option, active, onClick }: SideNavItemProps) => {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={active ?? false}
            tabIndex={active ? 0 : -1}
            onClick={onClick}
            className={cn(
                "rounded-control text-small flex h-8 w-full cursor-pointer items-center justify-between gap-2 px-2.5 text-left whitespace-nowrap lowercase transition-colors duration-(--dur-instant) select-none max-lg:h-10 max-lg:w-auto max-lg:shrink-0 max-lg:px-3",
                active
                    ? "bg-mint text-forest-text font-medium"
                    : "text-fg-muted hover:bg-surface-hover hover:text-fg"
            )}
        >
            <span className="truncate">{option.label}</span>
            {option.count !== undefined && (
                <span
                    className={cn(
                        "text-meta shrink-0 tabular-nums",
                        active ? "text-forest-text" : "text-fg-faint"
                    )}
                >
                    {option.count}
                </span>
            )}
        </button>
    );
};

export default SideNavItem;
