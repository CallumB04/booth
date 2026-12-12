import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface CardTitleProps {
    className?: string;
    children: ReactNode;
}

const CardTitle = ({ className, children }: CardTitleProps) => {
    return (
        <h3
            className={cn("text-fg text-body font-medium lowercase", className)}
        >
            {children}
        </h3>
    );
};

export default CardTitle;
