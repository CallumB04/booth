import { cn } from "../../util/cn";

interface DropdownInlineLabelProps {
    className?: string;
    text: string;
}

// Quiet key rendered inside a dropdown's trigger, e.g. the "team" in "team all".
// An alternative to InputLabel for filters, where a label above every control
// would take more room than the controls themselves.
const DropdownInlineLabel = ({ className, text }: DropdownInlineLabelProps) => {
    return (
        <span className={cn("text-fg-faint shrink-0 lowercase", className)}>
            {text}
        </span>
    );
};

export default DropdownInlineLabel;
