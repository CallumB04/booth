import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface PopupTitleProps {
    className?: string;
    id?: string;
    capitalize?: boolean;
    children: ReactNode;
}

const PopupTitle = ({
    className,
    id,
    capitalize,
    children,
}: PopupTitleProps) => {
    return (
        <h2
            id={id}
            className={cn(
                "text-fg text-lead font-medium",
                !capitalize && "lowercase",
                className
            )}
        >
            {children}
        </h2>
    );
};

export default PopupTitle;
