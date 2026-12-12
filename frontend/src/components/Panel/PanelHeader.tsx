import type { ReactNode } from "react";
import { cn } from "../../util/cn";
import CountBadge from "../CountBadge/CountBadge";

interface PanelHeaderProps {
    className?: string;
    title?: string;
    count?: number; // badge beside the title
    action?: ReactNode; // link or control pinned to the right
}

const PanelHeader = ({ className, title, count, action }: PanelHeaderProps) => {
    return (
        <div
            className={cn(
                "border-b-hairline flex h-11 shrink-0 items-center justify-between gap-4 border-b px-4",
                className
            )}
        >
            <div className="flex items-center gap-2.5">
                {title && (
                    <h2 className="text-fg text-body font-medium lowercase">
                        {title}
                    </h2>
                )}
                {count !== undefined && <CountBadge>{count}</CountBadge>}
            </div>
            {action}
        </div>
    );
};

export default PanelHeader;
