import { useId, type ChangeEvent, type KeyboardEvent } from "react";
import { cn } from "../../util/cn";
import InputLabel from "../Text/InputLabel";
import { INPUT_BASE } from "./inputClasses";

interface InputProps {
    className?: string;
    containerClassName?: string; // div containing label and input
    id?: string;
    name?: string;
    type?: string;
    placeholder?: string;
    label?: string;
    value?: string; // controlled, pass with onChange
    defaultValue?: string;
    disabled?: boolean;
    required?: boolean;
    autoFocus?: boolean;
    autoComplete?: string;
    spellCheck?: boolean;
    "aria-label"?: string;
    onChange?: (value: string) => void;
    onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
    onBlur?: () => void;
}

const Input = ({
    className,
    containerClassName,
    id,
    name,
    type,
    placeholder,
    label,
    value,
    defaultValue,
    disabled,
    required,
    autoFocus,
    autoComplete,
    spellCheck,
    "aria-label": ariaLabel,
    onChange,
    onKeyDown,
    onBlur,
}: InputProps) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        // send new value to parent component
        if (onChange) {
            onChange(event.target.value);
        }
    };

    return (
        <div className={cn("space-y-input-label", containerClassName)}>
            {label && <InputLabel text={label} htmlFor={inputId} />}
            <input
                id={inputId}
                name={name}
                type={type ?? "text"}
                placeholder={placeholder}
                value={value}
                defaultValue={value === undefined ? defaultValue : undefined}
                disabled={disabled}
                required={required}
                autoFocus={autoFocus}
                data-autofocus={autoFocus || undefined}
                autoComplete={autoComplete}
                spellCheck={spellCheck}
                aria-label={ariaLabel}
                onChange={handleChange}
                onKeyDown={onKeyDown}
                onBlur={onBlur}
                className={cn(INPUT_BASE, className)}
            />
        </div>
    );
};

export default Input;
