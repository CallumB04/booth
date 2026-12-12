import { useState } from "react";
import { cn } from "../../util/cn";

interface ToggleProps {
    className?: string; // classes for the track
    containerClassName?: string; // label containing track and text
    label?: string;
    checked?: boolean; // controlled, takes over from the internal state
    defaultChecked?: boolean;
    disabled?: boolean;
    onChange?: (checked: boolean) => void;
}

const Toggle = ({
    className,
    containerClassName,
    label,
    checked,
    defaultChecked,
    disabled,
    onChange,
}: ToggleProps) => {
    const [internalChecked, setInternalChecked] = useState<boolean>(
        defaultChecked ?? false
    );

    const isChecked = checked ?? internalChecked;

    const handleChange = () => {
        const newValue = !isChecked;
        setInternalChecked(newValue);

        // send new value to parent component
        if (onChange) {
            onChange(newValue);
        }
    };

    return (
        <label
            className={cn(
                "relative flex w-max items-center gap-2.5 select-none",
                disabled ? "cursor-not-allowed" : "cursor-pointer",
                containerClassName
            )}
        >
            {/* Hidden native input keeps the control keyboard accessible, the
                track beside it draws the focus ring */}
            <input
                type="checkbox"
                role="switch"
                className="peer sr-only"
                checked={isChecked}
                disabled={disabled}
                onChange={handleChange}
            />
            {/* Track */}
            <span
                className={cn(
                    "rounded-pill peer-focus-visible:outline-focus flex h-5 w-9 shrink-0 items-center border p-0.5 transition-colors duration-(--dur-quick) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                    isChecked
                        ? "bg-forest border-forest"
                        : "border-control-border bg-control-bg",
                    disabled &&
                        "border-control-disabled-border bg-control-disabled-bg",
                    className
                )}
            >
                {/* Knob */}
                <span
                    className={cn(
                        "rounded-pill size-3.5 transition-transform duration-(--dur-quick) ease-out",
                        isChecked
                            ? "bg-on-forest translate-x-4"
                            : "bg-fg-faint",
                        disabled && "bg-fg-disabled"
                    )}
                />
            </span>
            {label && (
                <span
                    className={cn(
                        "text-body",
                        disabled ? "text-fg-disabled" : "text-fg"
                    )}
                >
                    {label}
                </span>
            )}
        </label>
    );
};

export default Toggle;
