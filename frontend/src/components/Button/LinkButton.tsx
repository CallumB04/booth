import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../util/cn";
import type { ButtonSize, ButtonVariant } from "./Button";
import Button from "./Button";

interface LinkButtonProps {
    className?: string; // the button, which fills the link
    linkClassName?: string; // the link wrapper, set widths here
    variant: ButtonVariant;
    size?: ButtonSize;
    to: string;
    children: ReactNode;
    disabled?: boolean;
    onClick?: () => void;
}

// A Button that navigates. The link is the focusable element, the button
// inside is taken out of the tab order so it is one stop, not two.
const LinkButton = ({
    className,
    linkClassName,
    variant,
    size,
    to,
    children,
    disabled,
    onClick,
}: LinkButtonProps) => {
    return (
        <Link
            to={to}
            aria-disabled={disabled || undefined}
            className={cn(
                "rounded-control block w-max",
                disabled && "pointer-events-none",
                linkClassName
            )}
            onClick={onClick}
        >
            <Button
                className={cn("w-full", className)}
                variant={variant}
                size={size}
                disabled={disabled}
                tabIndex={-1}
            >
                {children}
            </Button>
        </Link>
    );
};

export default LinkButton;
