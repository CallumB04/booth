import { cn } from "../../util/cn";

interface LoadingSpinnerProps {
    className?: string;
    variant: "bg" | "surface" | "btn-disabled"; // what it sits on, and so its size
}

// A ring that spins. Prefer a Skeleton for anything that has a shape to hold,
// this is for buttons and the rare full-page wait.
const LoadingSpinner = ({ className, variant }: LoadingSpinnerProps) => {
    return (
        <span
            role="status"
            aria-label="loading"
            className={cn(
                "rounded-pill block shrink-0 animate-spin border-2 border-current border-t-transparent",
                variant === "btn-disabled"
                    ? "text-fg-disabled size-3.5"
                    : "text-brand size-6",
                className
            )}
        />
    );
};

export default LoadingSpinner;
