import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface PageHeaderProps {
    className?: string;
    children: ReactNode;
}

const PageHeader = ({ className, children }: PageHeaderProps) => {
    return (
        <h1 className={cn("text-fg text-h3 type-heading lowercase", className)}>
            {children}
        </h1>
    );
};

export default PageHeader;
