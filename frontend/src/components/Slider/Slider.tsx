import { useId, useState, type ChangeEvent } from "react";
import { cn } from "../../util/cn";
import InputLabel from "../Text/InputLabel";

interface SliderProps {
    className?: string; // the track row
    containerClassName?: string; // div containing label and track
    label?: string;
    value?: number; // controlled, pass with onChange
    defaultValue?: number;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    formatValue?: (value: number) => string; // the readout, e.g. "75%"
    onChange?: (value: number) => void; // while dragging
    onCommit?: (value: number) => void; // once, when the thumb is let go
}

const THUMB_PX = 16;

// A native range input, so keyboard, touch and screen readers all work. It is
// invisible and laid over a track and thumb drawn to match the other controls.
const Slider = ({
    className,
    containerClassName,
    label,
    value,
    defaultValue,
    min = 0,
    max = 100,
    step = 1,
    disabled,
    formatValue,
    onChange,
    onCommit,
}: SliderProps) => {
    const [internalValue, setInternalValue] = useState<number>(
        defaultValue ?? min
    );
    const id = useId();

    const current = value ?? internalValue;
    const fraction = max > min ? (current - min) / (max - min) : 0;

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const next = Number(event.target.value);
        setInternalValue(next);

        // send new value to parent component
        if (onChange) {
            onChange(next);
        }
    };

    const commit = () => {
        if (onCommit) onCommit(current);
    };

    return (
        <div className={cn("space-y-input-label", containerClassName)}>
            {label && <InputLabel text={label} htmlFor={id} />}
            <div className={cn("flex items-center gap-3", className)}>
                <div className="relative h-5 min-w-0 flex-1">
                    <input
                        id={id}
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={current}
                        disabled={disabled}
                        aria-label={label ? undefined : "value"}
                        aria-valuetext={
                            formatValue ? formatValue(current) : undefined
                        }
                        onChange={handleChange}
                        onPointerUp={commit}
                        onKeyUp={commit}
                        className={cn(
                            "peer absolute inset-0 z-10 m-0 size-full opacity-0",
                            disabled ? "cursor-not-allowed" : "cursor-pointer"
                        )}
                    />
                    {/* Track and fill */}
                    <div className="bg-hairline-strong rounded-pill absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden">
                        <div
                            className={cn(
                                "h-full",
                                disabled ? "bg-fg-disabled" : "bg-forest"
                            )}
                            style={{ width: `${fraction * 100}%` }}
                        />
                    </div>
                    {/* Thumb, kept inside the track at both ends */}
                    <div
                        className={cn(
                            "rounded-pill bg-surface peer-focus-visible:outline-focus absolute top-1/2 size-4 -translate-y-1/2 border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                            disabled ? "border-fg-disabled" : "border-forest"
                        )}
                        style={{
                            left: `calc(${fraction * 100}% - ${fraction * THUMB_PX}px)`,
                        }}
                    />
                </div>
                {formatValue && (
                    <output
                        htmlFor={id}
                        className="text-fg text-small w-12 shrink-0 text-right tabular-nums"
                    >
                        {formatValue(current)}
                    </output>
                )}
            </div>
        </div>
    );
};

export default Slider;
