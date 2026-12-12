import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface PopupDescriptionProps {
    className?: string;
    capitalize?: boolean;
    children: ReactNode;
}

const PopupDescription = ({
    className,
    capitalize,
    children,
}: PopupDescriptionProps) => {
    return (
        <p
            className={cn(
                "text-fg-muted text-small",
                !capitalize && "lowercase",
                className
            )}
        >
            {children}
        </p>
    );
};

export default PopupDescription;
