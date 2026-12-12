import { cn } from "../../util/cn";

interface InputLabelProps {
    className?: string;
    text: string;
    htmlFor?: string; // id of the control this labels
}

const InputLabel = ({ className, text, htmlFor }: InputLabelProps) => {
    return (
        <label
            htmlFor={htmlFor}
            className={cn(
                "text-fg-muted text-small block w-max lowercase",
                className
            )}
        >
            {text}
        </label>
    );
};

export default InputLabel;
