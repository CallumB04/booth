import { cn } from "../../util/cn";
import CardTitle from "./CardTitle";
import CardDescription from "./CardDescription";
import type { ReactNode } from "react";

type CardVariant = "default" | "muted" | "tonal" | "border" | "dashed";
type CardSize = "default" | "sm" | "xs";

interface CardProps {
    className?: string;
    children?: ReactNode;
    variant?: CardVariant;
    size?: CardSize;
    title?: string;
    description?: string;
    onClick?: () => void;
}

const PADDING: Record<CardSize, string> = {
    default: "p-5",
    sm: "p-4",
    xs: "p-3",
};

// A bordered surface. Cards never carry a shadow, only floating layers do.
// Note the default width is the content's, pass w-full for list cards.
const Card = ({
    className,
    children,
    variant = "default",
    size = "default",
    title,
    description,
    onClick,
}: CardProps) => {
    const classes = cn(
        "border-hairline rounded-card flex w-max flex-col gap-3 border text-left transition-colors duration-(--dur-instant)",
        PADDING[size],
        variant === "default" && "bg-surface",
        variant === "muted" && "bg-surface-sunken",
        // Anything booth produced, or a note that needs marking out
        variant === "tonal" && "border-mint-strong bg-mint",
        variant === "border" && "bg-transparent",
        variant === "dashed" &&
            "border-hairline-strong bg-transparent border-dashed",
        onClick && "hover:border-hairline-strong cursor-pointer",
        className
    );

    const contents = (
        <>
            {(title || description) && (
                <div className="space-y-1">
                    {title && <CardTitle>{title}</CardTitle>}
                    {description && (
                        <CardDescription>{description}</CardDescription>
                    )}
                </div>
            )}
            {children}
        </>
    );

    // Clickable cards are real buttons so they can be reached by keyboard
    if (onClick) {
        return (
            <button type="button" className={classes} onClick={onClick}>
                {contents}
            </button>
        );
    }

    return <div className={classes}>{contents}</div>;
};

export default Card;
