import { useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../../util/cn";
import NavigatorItem from "./NavigatorItem";

export type NavigatorOption = {
    label: string; // also the key, keep it unique within one Navigator
    count?: number; // badge after the label, never fold a count into the label
    countVariant?: "neutral" | "attention";
    trailing?: ReactNode;
    onClick?: () => void;
};

interface NavigatorProps {
    className?: string;
    options: NavigatorOption[];
    activeLabel?: string; // controlled, e.g. from a URL search param
    defaultOptionLabel?: string;
    "aria-label"?: string;
    onChange?: (option: NavigatorOption) => void;
}

// Segmented control for switching between views of the same page
const Navigator = ({
    className,
    options,
    activeLabel,
    defaultOptionLabel,
    "aria-label": ariaLabel,
    onChange,
}: NavigatorProps) => {
    const [internalLabel, setInternalLabel] = useState<string | undefined>(
        defaultOptionLabel
    );

    // falls back to the first option when the label matches nothing
    const currentLabel = activeLabel ?? internalLabel;
    const activeOption =
        options.find((o) => o.label === currentLabel) ?? options[0];

    const select = (option: NavigatorOption) => {
        setInternalLabel(option.label);
        if (option.onClick) option.onClick();
        if (onChange) onChange(option);
    };

    // arrow keys move between tabs, as a tablist should
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();

        const index = options.indexOf(activeOption);
        const step = event.key === "ArrowRight" ? 1 : -1;
        const next = options[(index + step + options.length) % options.length];
        select(next);

        const tabs =
            event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]');
        tabs[options.indexOf(next)]?.focus();
    };

    return (
        <div
            role="tablist"
            aria-label={ariaLabel}
            onKeyDown={handleKeyDown}
            className={cn(
                "border-hairline bg-surface-sunken rounded-control flex h-9 w-max items-center gap-0.5 border p-0.5 max-sm:h-10",
                className
            )}
        >
            {options.map((o) => (
                <NavigatorItem
                    key={o.label}
                    option={o}
                    active={o === activeOption}
                    onClick={() => select(o)}
                />
            ))}
        </div>
    );
};

export default Navigator;
