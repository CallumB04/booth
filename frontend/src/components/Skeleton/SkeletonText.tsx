import { cn } from "../../util/cn";
import Skeleton from "./Skeleton";

interface SkeletonTextProps {
    className?: string;
    lines?: number;
}

// A paragraph's worth of placeholder lines, the last one short
const SkeletonText = ({ className, lines = 3 }: SkeletonTextProps) => {
    return (
        <span
            aria-hidden="true"
            className={cn("flex w-full flex-col gap-2", className)}
        >
            {Array.from({ length: lines }, (_, index) => (
                <Skeleton
                    key={index}
                    className={cn(
                        "h-3.5",
                        index === lines - 1 && lines > 1 ? "w-3/5" : "w-full"
                    )}
                />
            ))}
        </span>
    );
};

export default SkeletonText;
