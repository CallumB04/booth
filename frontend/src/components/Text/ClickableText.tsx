import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface ClickableTextProps {
    className?: string;
    children: ReactNode;
    onClick: () => void;
}

// A text link that runs an action, underlined on hover
const ClickableText = ({
    className,
    children,
    onClick,
}: ClickableTextProps) => {
    return (
        <button
            type="button"
            className={cn(
                "text-forest-text text-small rounded-machine w-max cursor-pointer font-medium underline-offset-3 hover:underline",
                className
            )}
            onClick={onClick}
        >
            {children}
        </button>
    );
};

export default ClickableText;
