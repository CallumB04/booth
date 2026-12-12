import { useId, type ChangeEvent, type KeyboardEvent, type Ref } from "react";
import { cn } from "../../util/cn";
import InputLabel from "../Text/InputLabel";
import { INPUT_BASE } from "../Input/inputClasses";

interface TextareaProps {
    className?: string;
    containerClassName?: string; // div containing label and textarea
    id?: string;
    name?: string;
    ref?: Ref<HTMLTextAreaElement>;
    placeholder?: string;
    label?: string;
    value?: string; // controlled, pass with onChange
    defaultValue?: string;
    rows?: number;
    disabled?: boolean;
    autoFocus?: boolean;
    "aria-label"?: string;
    onChange?: (value: string) => void;
    onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
    onBlur?: () => void;
}

const Textarea = ({
    className,
    containerClassName,
    id,
    name,
    ref,
    placeholder,
    label,
    value,
    defaultValue,
    rows,
    disabled,
    autoFocus,
    "aria-label": ariaLabel,
    onChange,
    onKeyDown,
    onBlur,
}: TextareaProps) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;

    const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
        // send new value to parent component
        if (onChange) {
            onChange(event.target.value);
        }
    };

    return (
        <div className={cn("space-y-input-label", containerClassName)}>
            {label && <InputLabel text={label} htmlFor={textareaId} />}
            <textarea
                id={textareaId}
                name={name}
                ref={ref}
                placeholder={placeholder}
                value={value}
                defaultValue={value === undefined ? defaultValue : undefined}
                rows={rows ?? 4}
                disabled={disabled}
                autoFocus={autoFocus}
                data-autofocus={autoFocus || undefined}
                aria-label={ariaLabel}
                onChange={handleChange}
                onKeyDown={onKeyDown}
                onBlur={onBlur}
                className={cn(
                    INPUT_BASE,
                    "block h-auto resize-y py-2 leading-normal",
                    className
                )}
            />
        </div>
    );
};

export default Textarea;
