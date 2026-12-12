import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../../util/cn";

interface SidebarLinkProps {
    className?: string;
    text: string;
    icon: ReactNode;
    to: string;
    trailing?: ReactNode; // count pinned to the right
    open?: boolean; // is this the current open page?
}

const SidebarLink = ({
    className,
    text,
    icon,
    to,
    trailing,
    open,
}: SidebarLinkProps) => {
    return (
        <Link
            to={to}
            aria-current={open ? "page" : undefined}
            className={cn(
                "rounded-control text-small flex h-8 w-full items-center gap-2.5 px-2.5 lowercase transition-colors duration-(--dur-instant)",
                open
                    ? "bg-mint text-forest-text font-medium"
                    : "text-fg-muted hover:bg-surface-hover hover:text-fg",
                className
            )}
        >
            <span className="shrink-0">{icon}</span>
            <span className="truncate">{text}</span>
            {trailing && <span className="ml-auto shrink-0">{trailing}</span>}
        </Link>
    );
};

export default SidebarLink;
