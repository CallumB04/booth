import { cn } from "../../util/cn";
import KeyHint from "../KeyHint/KeyHint";
import type { SearchOption } from "./SearchPopup";

interface SearchPopupItemProps {
    className?: string;
    id: string;
    option: SearchOption;
    active?: boolean; // the row the arrow keys are on
    onClick?: () => void;
    onHover?: () => void;
}

const SearchPopupItem = ({
    className,
    id,
    option,
    active,
    onClick,
    onHover,
}: SearchPopupItemProps) => {
    return (
        <button
            type="button"
            id={id}
            role="option"
            aria-selected={active ?? false}
            // focus stays in the query field, the arrow keys move the highlight
            tabIndex={-1}
            onClick={onClick}
            onMouseMove={onHover}
            className={cn(
                "rounded-control flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left",
                active && "bg-surface-hover",
                className
            )}
        >
            {option.icon && (
                <span className="text-fg-muted flex shrink-0">
                    {option.icon}
                </span>
            )}
            <span className="text-fg text-body flex-1 truncate">
                {option.label}
            </span>
            {option.shortcut ? (
                <KeyHint keys={option.shortcut} />
            ) : (
                option.meta && (
                    <span
                        className={cn(
                            "text-fg-faint text-meta shrink-0",
                            option.metaMono
                                ? "font-mono tabular-nums"
                                : "lowercase"
                        )}
                    >
                        {option.meta}
                    </span>
                )
            )}
        </button>
    );
};

export default SearchPopupItem;
