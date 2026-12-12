import { type ChangeEvent, type KeyboardEvent } from "react";
import { cn } from "../../util/cn";
import InputLabel from "../Text/InputLabel";
import { SearchIcon } from "lucide-react";
import { INPUT_BASE } from "../Input/inputClasses";

interface SearchBarProps {
    className?: string;
    containerClassName?: string; // div containing label and input
    placeholder?: string;
    label?: string;
    value?: string; // controlled, pass with onChange
    defaultValue?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    onChange?: (value: string) => void;
    onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}

const SearchBar = ({
    className,
    containerClassName,
    placeholder,
    label,
    value,
    defaultValue,
    disabled,
    autoFocus,
    onChange,
    onKeyDown,
}: SearchBarProps) => {
    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        // send new value to parent component
        if (onChange) {
            onChange(event.target.value);
        }
    };

    return (
        <div className={cn("space-y-input-label", containerClassName)}>
            {label && <InputLabel text={label} />}
            <div className="relative">
                <input
                    type="search"
                    placeholder={placeholder ?? "search"}
                    aria-label={label ?? placeholder ?? "search"}
                    value={value}
                    defaultValue={
                        value === undefined ? defaultValue : undefined
                    }
                    disabled={disabled}
                    autoFocus={autoFocus}
                    data-autofocus={autoFocus || undefined}
                    onChange={handleChange}
                    onKeyDown={onKeyDown}
                    className={cn(INPUT_BASE, "pl-9", className)}
                />
                <SearchIcon
                    size={15}
                    className="text-fg-faint pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                />
            </div>
        </div>
    );
};

export default SearchBar;
