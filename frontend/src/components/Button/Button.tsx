import type { MouseEvent, ReactNode } from "react";
import { cn } from "../../util/cn";
import LoadingSpinner from "../LoadingSpinner/LoadingSpinner";

export type ButtonVariant =
    | "primary" // forest fill, one per screen
    | "secondary" // quiet bordered default
    | "tonal" // mint tint, for booth's own actions
    | "ghost" // no border until hovered
    | "danger" // outlined, never filled
    | "danger-ghost"
    | "inverse"; // light on ink, for use inside surface-ink

export type ButtonSize = "default" | "sm" | "xs";

interface ButtonProps {
    className?: string;
    variant: ButtonVariant;
    size?: ButtonSize;
    type?: "button" | "submit";
    children: ReactNode;
    disabled?: boolean;
    loading?: boolean; // shows a spinner and blocks clicks
    autoFocus?: boolean; // takes focus when its popup opens
    title?: string;
    tabIndex?: number;
    "aria-label"?: string;
    onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
    default: "h-9 gap-2 px-3.5 text-small",
    sm: "h-8 gap-1.5 px-3 text-small",
    xs: "h-7 gap-1.5 px-2.5 text-meta",
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
    primary: "bg-forest text-on-forest hover:bg-forest-hover",
    secondary:
        "bg-control-bg border-control-border text-fg hover:bg-surface-hover hover:border-control-border-hover",
    tonal: "bg-mint text-forest-text hover:bg-mint-strong",
    ghost: "text-fg-muted hover:bg-surface-hover hover:text-fg",
    danger: "border-danger-text/30 text-danger-text hover:bg-danger-tint",
    "danger-ghost": "text-danger-text hover:bg-danger-tint",
    inverse: "bg-fg-on-ink text-ink hover:bg-fg-on-ink/88",
};

const isBordered = (variant: ButtonVariant) =>
    variant === "secondary" || variant === "danger";

const Button = ({
    className,
    variant,
    size = "default",
    type = "button",
    children,
    disabled,
    loading,
    autoFocus,
    title,
    tabIndex,
    "aria-label": ariaLabel,
    onClick,
}: ButtonProps) => {
    const isInactive = disabled || loading;

    return (
        <button
            type={type}
            className={cn(
                // every size grows to a 40px target on a phone, where it is
                // pressed with a thumb rather than a pointer
                "rounded-control flex w-max shrink-0 items-center justify-center border border-transparent font-medium whitespace-nowrap transition-colors duration-(--dur-instant) select-none max-sm:min-h-10",
                SIZE_CLASSES[size],
                isInactive
                    ? cn(
                          "text-fg-disabled cursor-not-allowed",
                          variant !== "ghost" &&
                              variant !== "danger-ghost" &&
                              "bg-control-disabled-bg",
                          isBordered(variant) &&
                              "border-control-disabled-border"
                      )
                    : cn("cursor-pointer", VARIANT_CLASSES[variant]),
                className
            )}
            disabled={isInactive}
            aria-busy={loading || undefined}
            data-autofocus={autoFocus || undefined}
            aria-label={ariaLabel}
            title={title}
            tabIndex={tabIndex}
            onClick={onClick}
        >
            {loading && <LoadingSpinner variant="btn-disabled" />}
            {children}
        </button>
    );
};

export default Button;
