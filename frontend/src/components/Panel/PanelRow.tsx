import type { KeyboardEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../util/cn";

interface PanelRowProps {
    className?: string;
    children: ReactNode;
    unread?: boolean; // tints the row, used for inbox items
    onClick?: () => void;
    to?: string; // makes the whole row a real link, so it opens in a new tab too
    title?: string;
    "aria-label"?: string;
}

// One line inside a Panel, hairline separated from the row below it. With an
// onClick the row is focusable and answers Enter and Space. It is a div with a
// button role, not a <button>, so a row can still hold its own action buttons.
const PanelRow = ({
    className,
    children,
    unread,
    onClick,
    to,
    title,
    "aria-label": ariaLabel,
}: PanelRowProps) => {
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        // keys pressed on a control inside the row belong to that control
        if (event.target !== event.currentTarget) return;

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (onClick) onClick();
        }
    };

    const classes = cn(
        "border-b-hairline flex items-center gap-3.5 border-b px-4 py-3 transition-colors duration-(--dur-instant) last:border-b-0",
        unread && "bg-mint/50",
        (onClick || to) &&
            "hover:bg-surface-hover cursor-pointer focus-visible:outline-offset-[-2px]",
        className
    );

    if (to) {
        return (
            <Link
                to={to}
                title={title}
                aria-label={ariaLabel}
                className={classes}
                onClick={onClick}
            >
                {children}
            </Link>
        );
    }

    return (
        <div
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
            className={classes}
            title={title}
            aria-label={ariaLabel}
            onClick={onClick}
            onKeyDown={onClick ? handleKeyDown : undefined}
        >
            {children}
        </div>
    );
};

export default PanelRow;
