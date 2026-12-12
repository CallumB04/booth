import { useState } from "react";
import { cn } from "../../util/cn";
import { CheckIcon } from "lucide-react";

interface CheckboxProps {
    className?: string; // classes for the box itself
    containerClassName?: string; // label containing box and text
    label?: string;
    checked?: boolean; // controlled, takes over from the internal state
    defaultChecked?: boolean;
    disabled?: boolean;
    onChange?: (checked: boolean) => void;
}

const Checkbox = ({
    className,
    containerClassName,
    label,
    checked,
    defaultChecked,
    disabled,
    onChange,
}: CheckboxProps) => {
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
                box beside it draws the focus ring */}
            <input
                type="checkbox"
                className="peer sr-only"
                checked={isChecked}
                disabled={disabled}
                onChange={handleChange}
            />
            <span
                className={cn(
                    "rounded-machine peer-focus-visible:outline-focus flex size-4 shrink-0 items-center justify-center border transition-colors duration-(--dur-instant) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                    isChecked
                        ? "bg-forest border-forest text-on-forest"
                        : "border-control-border bg-control-bg",
                    !disabled &&
                        !isChecked &&
                        "hover:border-control-border-hover",
                    disabled &&
                        "border-control-disabled-border bg-control-disabled-bg text-fg-disabled",
                    className
                )}
            >
                {isChecked && <CheckIcon size={11} strokeWidth={3.4} />}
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

export default Checkbox;
