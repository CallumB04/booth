import { cn } from "../../util/cn";
import CountBadge from "../CountBadge/CountBadge";
import type { NavigatorOption } from "./Navigator";

interface NavigatorItemProps {
    option: NavigatorOption;
    active?: boolean;
    onClick?: () => void;
}

const NavigatorItem = ({ option, active, onClick }: NavigatorItemProps) => {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={active ?? false}
            tabIndex={active ? 0 : -1}
            onClick={onClick}
            className={cn(
                "rounded-machine text-small flex h-full shrink-0 grow cursor-pointer items-center justify-center gap-1.5 border border-transparent px-2 whitespace-nowrap lowercase transition-colors duration-(--dur-instant) select-none sm:px-3",
                active
                    ? "bg-surface text-fg border-hairline font-medium"
                    : "text-fg-muted hover:text-fg"
            )}
        >
            {option.label}
            {option.count !== undefined && (
                <CountBadge variant={option.countVariant ?? "neutral"}>
                    {option.count}
                </CountBadge>
            )}
            {option.trailing}
        </button>
    );
};

export default NavigatorItem;
