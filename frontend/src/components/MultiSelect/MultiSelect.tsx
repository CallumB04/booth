import { useRef, useState, type ReactNode } from "react";
import { cn } from "../../util/cn";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import InputLabel from "../Text/InputLabel";
import Popout from "../Popout/Popout";
import useClickOutside from "../../hooks/useClickOutside";
import { INPUT_BASE } from "../Input/inputClasses";

export type MultiSelectOption = {
    label: string;
    value: string;
    description?: string; // optional secondary line (e.g. "free, 8 seats")
    icon?: ReactNode; // optional leading element (e.g. avatar / logo / icon)
};

interface MultiSelectProps {
    className?: string; // classes for the trigger button
    containerClassName?: string; // div containing label and multi select
    menuClassName?: string; // classes for the open options menu
    options: MultiSelectOption[];
    label?: string;
    placeholder?: string;
    values?: string[]; // controlled, takes over from the internal selection
    defaultValues?: string[]; // initially selected values, placeholder shown if empty
    disabled?: boolean;
    onChange?: (values: string[]) => void;
}

const MultiSelect = ({
    className,
    containerClassName,
    menuClassName,
    options,
    label,
    placeholder,
    values,
    defaultValues,
    disabled,
    onChange,
}: MultiSelectProps) => {
    const [internalValues, setInternalValues] = useState<string[]>(
        defaultValues ?? []
    );
    const [isOpen, setIsOpen] = useState<boolean>(false);

    const currentValues = values ?? internalValues;
    const selectedOptions = options.filter((o) =>
        currentValues.includes(o.value)
    );

    const containerRef = useRef<HTMLDivElement>(null);
    useClickOutside(containerRef, () => setIsOpen(false)); // close when click outside

    const handleToggle = (option: MultiSelectOption) => {
        const newValues = currentValues.includes(option.value)
            ? currentValues.filter((v) => v !== option.value)
            : [...currentValues, option.value];

        setInternalValues(newValues);

        // send new values to parent component
        if (onChange) {
            onChange(newValues);
        }
    };

    return (
        <div className={cn("space-y-input-label", containerClassName)}>
            {label && <InputLabel text={label} />}
            <div
                ref={containerRef}
                className="relative w-full"
                onKeyDown={(e) => {
                    if (e.key === "Escape" && isOpen) {
                        e.stopPropagation();
                        setIsOpen(false);
                    }
                }}
            >
                {/* Multi select element */}
                <button
                    type="button"
                    disabled={disabled}
                    aria-haspopup="listbox"
                    aria-expanded={isOpen}
                    onClick={() => setIsOpen((prev) => !prev)}
                    className={cn(
                        INPUT_BASE,
                        "flex cursor-pointer items-center gap-2.5 text-left",
                        className
                    )}
                >
                    <span
                        className={cn(
                            "min-w-0 flex-1 truncate",
                            selectedOptions.length === 0 && "text-fg-disabled"
                        )}
                    >
                        {selectedOptions.length === 0
                            ? (placeholder ?? "choose options")
                            : selectedOptions.map((o) => o.label).join(", ")}
                    </span>
                    {/* Count of selected options */}
                    {selectedOptions.length > 0 && (
                        <span className="bg-surface-hover text-fg-muted rounded-pill text-meta shrink-0 px-1.5 py-0.5 font-medium tabular-nums">
                            {selectedOptions.length}
                        </span>
                    )}
                    <ChevronDownIcon
                        size={16}
                        className={cn(
                            "text-fg-faint shrink-0 transition-transform duration-(--dur-quick)",
                            isOpen && "rotate-180"
                        )}
                    />
                </button>

                {/* Options menu */}
                {isOpen && !disabled && (
                    <Popout
                        xPos="right"
                        yPos="bottom"
                        title={label}
                        className={cn(
                            "flex max-h-100 w-full flex-col overflow-y-auto",
                            menuClassName
                        )}
                    >
                        <div
                            role="listbox"
                            aria-multiselectable="true"
                            className="flex flex-col p-1"
                        >
                            {options.map((o) => {
                                const isSelected = currentValues.includes(
                                    o.value
                                );

                                return (
                                    <button
                                        key={o.value}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => handleToggle(o)}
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

export default MultiSelect;
