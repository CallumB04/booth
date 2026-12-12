import type { ReactNode } from "react";
import { cn } from "../../util/cn";
import PanelHeader from "./PanelHeader";

interface PanelProps {
    className?: string;
    contentClassName?: string; // div containing the panel contents
    children?: ReactNode;
    title?: string;
    count?: number; // badge beside the title
    action?: ReactNode; // link or control pinned to the right of the header
    padded?: boolean; // pad the contents, leave off when filling with rows
}

// Bordered container that holds rows, the workhorse of every app page
const Panel = ({
    className,
    contentClassName,
    children,
    title,
    count,
    action,
    padded,
}: PanelProps) => {
    return (
        <section
            className={cn(
                "border-hairline bg-surface rounded-card w-full overflow-hidden border",
                className
            )}
        >
            {(title || action) && (
                <PanelHeader title={title} count={count} action={action} />
            )}
            <div className={cn(padded && "p-5", contentClassName)}>
                {children}
            </div>
        </section>
    );
};

export default Panel;
