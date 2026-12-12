import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface CardDescriptionProps {
    className?: string;
    children: ReactNode;
}

const CardDescription = ({ className, children }: CardDescriptionProps) => {
    return (
        <p
            className={cn(
                "text-fg-muted text-small measure lowercase",
                className
            )}
        >
            {children}
        </p>
    );
};

export default CardDescription;
