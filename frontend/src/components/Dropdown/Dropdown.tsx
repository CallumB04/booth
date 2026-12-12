import { useRef, useState, type ReactNode } from "react";
import { cn } from "../../util/cn";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import InputLabel from "../Text/InputLabel";
import DropdownInlineLabel from "./DropdownInlineLabel";
import Popout from "../Popout/Popout";
import useClickOutside from "../../hooks/useClickOutside";
import { INPUT_BASE, INPUT_SMALL } from "../Input/inputClasses";

export type DropdownOption = {
    label: string;
    value: string;
    description?: string; // optional secondary line (e.g. "free, 8 seats")
    icon?: ReactNode; // optional leading element (e.g. avatar / logo / icon)
};

type DropdownSize = "default" | "sm";

interface DropdownProps {
    className?: string; // classes for the trigger button
    containerClassName?: string; // div containing label and dropdown
    menuClassName?: string; // classes for the open options menu
    options: DropdownOption[];
    label?: string; // standard label, sits above the dropdown
    inlineLabel?: string; // quiet key inside the trigger instead, for filters
    stackedLabel?: string; // key above the value in a borderless cell, for a row of fields
    size?: DropdownSize;
    placeholder?: string;
    value?: string; // controlled, takes over from the internal selection
    defaultValue?: string; // initially selected value, placeholder shown if empty
    disabled?: boolean;
    onChange?: (value: string) => void;
}

const Dropdown = ({
    className,
    containerClassName,
    menuClassName,
    options,
    label,
    inlineLabel,
    stackedLabel,
    size = "default",
    placeholder,
    value,
    defaultValue,
    disabled,
    onChange,
}: DropdownProps) => {
    const [internalValue, setInternalValue] = useState<string>(
        defaultValue ?? ""
    );
    const [isOpen, setIsOpen] = useState<boolean>(false);

    const currentValue = value ?? internalValue;
    const selectedOption = options.find((o) => o.value === currentValue);

    const containerRef = useRef<HTMLDivElement>(null);
    useClickOutside(containerRef, () => setIsOpen(false)); // close when click outside

    const handleSelect = (option: DropdownOption) => {
        setInternalValue(option.value);
        setIsOpen(false);

        // send new value to parent component
        if (onChange) {
            onChange(option.value);
        }
    };

    const isStacked = stackedLabel !== undefined;
    const isSmall = size === "sm" && !isStacked;

    return (
        <div
            className={cn(
                "space-y-input-label",
                isSmall && "w-max space-y-0",
                containerClassName
            )}
        >
            {label && <InputLabel text={label} />}
            <div
                ref={containerRef}
                className={cn("relative w-full", isSmall && "w-max")}
                onKeyDown={(e) => {
                    if (e.key === "Escape" && isOpen) {
                        e.stopPropagation();
                        setIsOpen(false);
                    }
                }}
            >
                {/* Dropdown Element */}
                <button
                    type="button"
                    disabled={disabled}
                    aria-haspopup="listbox"
                    aria-expanded={isOpen}
                    onClick={() => setIsOpen((prev) => !prev)}
                    className={cn(
                        INPUT_BASE,
                        "flex cursor-pointer items-center gap-2 text-left max-sm:min-h-10",
                        isSmall && cn(INPUT_SMALL, "w-max gap-1.5"),
                        isStacked &&
                            "text-small hover:bg-surface-hover h-auto min-h-11 items-end gap-1 border-transparent bg-transparent px-2 py-1.5 hover:border-transparent focus-visible:border-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:border-transparent disabled:bg-transparent disabled:hover:bg-transparent",
                        !isSmall &&
                            selectedOption?.description &&
                            "h-auto py-1.5",
                        className
                    )}
                >
                    {inlineLabel && <DropdownInlineLabel text={inlineLabel} />}
                    {selectedOption?.icon}
                    <span
                        className={cn(
                            "flex min-w-0 flex-col",
                            isSmall ? "shrink-0" : isStacked ? "" : "flex-1"
                        )}
                    >
                        {isStacked && (
                            <span className="text-fg-faint text-meta truncate lowercase">
                                {stackedLabel}
                            </span>
                        )}
                        <span
                            className={cn(
                                "truncate",
                                isSmall && "lowercase",
                                !selectedOption && "text-fg-disabled"
                            )}
                        >
                            {selectedOption?.label ??
                                placeholder ??
                                "choose an option"}
                        </span>
                        {selectedOption?.description && !isStacked && (
                            <span className="text-fg-faint text-meta truncate">
                                {selectedOption.description}
                            </span>
                        )}
                    </span>
                    <ChevronDownIcon
                        size={isSmall || isStacked ? 14 : 16}
                        className={cn(
                            "text-fg-faint shrink-0 transition-transform duration-(--dur-quick)",
                            isStacked && "mb-0.5",
                            isOpen && "rotate-180"
                        )}
                    />
                </button>

                {/* Options menu */}
                {isOpen && !disabled && (
                    <Popout
                        xPos="right"
                        yPos="bottom"
                        title={label ?? inlineLabel ?? stackedLabel}
                        className={cn(
                            "flex max-h-100 flex-col overflow-y-auto",
                            isSmall
                                ? "min-w-44"
                                : isStacked
                                  ? "min-w-48"
                                  : "w-full",
                            menuClassName
                        )}
                    >
                        <div role="listbox" className="flex flex-col p-1">
                            {options.map((o) => {
                                const isSelected = o.value === currentValue;

                                return (
                                    <button
                                        key={o.value}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => handleSelect(o)}
                                        className={cn(
                                            "text-fg-muted hover:bg-surface-hover hover:text-fg rounded-control text-body flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-left transition-colors duration-(--dur-instant)",
                                            isSelected && "text-fg"
                                        )}
                                    >
                                        {o.icon}
                                        <span className="flex min-w-0 flex-1 flex-col">
                                            <span className="truncate">
                                                {o.label}
                                            </span>
                                            {o.description && (
                                                <span className="text-fg-faint text-meta truncate">
                                                    {o.description}
                                                </span>
                                            )}
                                        </span>
                                        {isSelected && (
                                            <CheckIcon
                                                size={15}
                                                className="text-brand shrink-0"
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </Popout>
                )}
            </div>
        </div>
    );
};

export default Dropdown;
