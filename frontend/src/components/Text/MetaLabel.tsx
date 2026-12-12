import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface MetaLabelProps {
    className?: string;
    children: ReactNode;
}

// The smallest text in the app: captions, timestamps, column heads. Sans and
// lowercase. Mono is kept for things a machine wrote.
const MetaLabel = ({ className, children }: MetaLabelProps) => {
    return (
        <span className={cn("text-fg-muted text-meta lowercase", className)}>
            {children}
        </span>
    );
};

export default MetaLabel;
