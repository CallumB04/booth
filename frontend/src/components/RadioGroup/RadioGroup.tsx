import { useId, useState } from "react";
import { cn } from "../../util/cn";
import InputLabel from "../Text/InputLabel";

export type RadioOption = {
    label: string;
    value: string;
    description?: string; // optional secondary line under the label
};

interface RadioGroupProps {
    className?: string; // div containing the options
    containerClassName?: string; // div containing label and options
    options: RadioOption[];
    label?: string;
    value?: string; // controlled, takes over from the internal selection
    defaultValue?: string; // initially selected value, none selected if empty
    boxed?: boolean; // draw each option as a selectable card
    disabled?: boolean;
    onChange?: (value: string) => void;
}

const RadioGroup = ({
    className,
    containerClassName,
    options,
    label,
    value,
    defaultValue,
    boxed,
    disabled,
    onChange,
}: RadioGroupProps) => {
    const [internalValue, setInternalValue] = useState<string>(
        defaultValue ?? ""
    );
    const groupName = useId();

    const currentValue = value ?? internalValue;

    const handleSelect = (option: RadioOption) => {
        setInternalValue(option.value);

        // send new value to parent component
        if (onChange) {
            onChange(option.value);
        }
    };

    return (
        <div className={cn("space-y-input-label", containerClassName)}>
            {label && <InputLabel text={label} />}
            <div
                role="radiogroup"
                aria-label={label}
                className={cn(boxed ? "space-y-2" : "space-y-2.5", className)}
            >
                {options.map((o) => {
                    const isSelected = o.value === currentValue;

                    return (
                        <label
                            key={o.value}
                            className={cn(
                                "relative flex items-start gap-2.5 select-none",
                                boxed
                                    ? "rounded-card has-focus-visible:outline-focus border p-3.5 transition-colors duration-(--dur-instant) has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                                    : "w-max",
                                boxed &&
                                    (isSelected
                                        ? "border-mint-strong bg-mint"
                                        : "border-hairline bg-surface hover:border-hairline-strong"),
                                disabled
                                    ? "cursor-not-allowed"
                                    : "cursor-pointer"
                            )}
                        >
                            {/* Hidden native input, keeps the control keyboard accessible */}
                            <input
                                type="radio"
                                name={groupName}
                                className="peer sr-only"
                                checked={isSelected}
                                disabled={disabled}
                                onChange={() => handleSelect(o)}
                            />
                            <span
                                className={cn(
                                    "rounded-pill mt-0.5 flex size-4 shrink-0 items-center justify-center border transition-colors duration-(--dur-instant)",
                                    !boxed &&
                                        "peer-focus-visible:outline-focus peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                                    isSelected
                                        ? "border-forest bg-control-bg"
                                        : "border-control-border bg-control-bg",
                                    !disabled &&
                                        !isSelected &&
                                        "hover:border-control-border-hover",
                                    disabled &&
                                        "border-control-disabled-border bg-control-disabled-bg"
                                )}
                            >
                                {/* Inner dot, only shown once selected */}
                                {isSelected && (
                                    <span
                                        className={cn(
                                            "rounded-pill size-2",
                                            disabled
                                                ? "bg-fg-disabled"
                                                : "bg-forest"
                                        )}
                                    />
                                )}
                            </span>
                            <span className="flex flex-col gap-0.5">
                                <span
                                    className={cn(
                                        "text-body",
                                        boxed && "font-medium",
                                        disabled
                                            ? "text-fg-disabled"
                                            : "text-fg"
                                    )}
                                >
                                    {o.label}
                                </span>
                                {o.description && (
                                    <span className="text-fg-muted text-small">
                                        {o.description}
                                    </span>
                                )}
                            </span>
                        </label>
                    );
                })}
            </div>
        </div>
    );
};

export default RadioGroup;
