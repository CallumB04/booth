import type { ReactNode, Ref } from "react";
import { cn } from "../../util/cn";

type PopoutXPosition = "left" | "right";
type PopoutYPosition = "top" | "bottom";

// Menu surface, one of the few things allowed a shadow because it floats. It
// carries no padding of its own, so rows and hairlines inside run full width.
interface PopoutProps {
    className?: string;
    contentClassName?: string; // classes for content container when title is provided
    children: ReactNode;
    xPos: PopoutXPosition; // which way the menu extends from its anchor
    yPos: PopoutYPosition;
    ref?: Ref<HTMLDivElement>;
    title?: string;
}

const Popout = ({
    className,
    contentClassName,
    children,
    xPos,
    yPos,
    ref,
    title,
}: PopoutProps) => {
    return (
        <div
            className={cn(
                "bg-float-bg border-float-border rounded-card shadow-float float-enter absolute z-(--z-popout) w-max min-w-30 overflow-hidden border",
                xPos === "left" && "right-0",
                xPos === "right" && "left-0",
                yPos === "top" && "bottom-full mb-1.5",
                yPos === "bottom" && "top-full mt-1.5",
                className
            )}
            ref={ref}
        >
            {title && (
                <p className="text-fg-faint text-meta w-full px-3 pt-2.5 pb-1 lowercase">
                    {title}
                </p>
            )}
            {title ? (
                <div
                    className={cn(
                        "flex min-h-0 flex-1 flex-col",
                        contentClassName
                    )}
                >
                    {children}
                </div>
            ) : (
                children
            )}
        </div>
    );
};

export default Popout;
