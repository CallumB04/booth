import { useState, type KeyboardEvent } from "react";
import { cn } from "../../util/cn";
import SideNavItem from "./SideNavItem";

export type SideNavOption = {
    label: string; // also the key, keep it unique within one SideNav
    count?: number;
    onClick?: () => void;
};

interface SideNavProps {
    className?: string;
    options: SideNavOption[];
    activeLabel?: string; // controlled, e.g. from the route
    defaultOptionLabel?: string;
    "aria-label"?: string;
    onChange?: (option: SideNavOption) => void;
}

// Vertical tab column, used down the side of Knowledge and Settings
const SideNav = ({
    className,
    options,
    activeLabel,
    defaultOptionLabel,
    "aria-label": ariaLabel,
    onChange,
}: SideNavProps) => {
    const [internalLabel, setInternalLabel] = useState<string | undefined>(
        defaultOptionLabel
    );

    // falls back to the first option when the label matches nothing
    const currentLabel = activeLabel ?? internalLabel;
    const activeOption =
        options.find((o) => o.label === currentLabel) ?? options[0];

    const select = (option: SideNavOption) => {
        setInternalLabel(option.label);
        if (option.onClick) option.onClick();
        if (onChange) onChange(option);
    };

    // arrow keys move between tabs, as a tablist should
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        // up and down in the column, left and right when it is a strip
        const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
        const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
        if (!forward && !back) return;
        event.preventDefault();

        const index = options.indexOf(activeOption);
        const step = forward ? 1 : -1;
        const next = options[(index + step + options.length) % options.length];
        select(next);

        const tabs =
            event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]');
        tabs[options.indexOf(next)]?.focus();
    };

    return (
        <div
            role="tablist"
            aria-orientation="vertical"
            aria-label={ariaLabel}
            onKeyDown={handleKeyDown}
            // a column beside the content at lg; below that a strip above it
            // that scrolls sideways, so the sections cost one row not four
            className={cn(
                "scrollbar-none flex w-full gap-0.5 max-lg:overflow-x-auto lg:flex-col",
                className
            )}
        >
            {options.map((o) => (
                <SideNavItem
                    key={o.label}
                    option={o}
                    active={o === activeOption}
                    onClick={() => select(o)}
                />
            ))}
        </div>
    );
};

export default SideNav;
