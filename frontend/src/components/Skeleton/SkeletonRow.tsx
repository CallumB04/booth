import { cn } from "../../util/cn";
import Skeleton from "./Skeleton";

interface SkeletonRowProps {
    className?: string;
    avatar?: boolean; // rows that start with a person; most lists do not
}

// Placeholder with the same geometry as a PanelRow, so a list does not jump
// when the real rows arrive
const SkeletonRow = ({ className, avatar }: SkeletonRowProps) => {
    return (
        <div
            aria-hidden="true"
            className={cn(
                "border-b-hairline flex items-center gap-3.5 border-b px-4 py-3 last:border-b-0",
                className
            )}
        >
            {avatar && <Skeleton className="rounded-pill size-7 shrink-0" />}
            <div className="flex min-w-0 flex-1 flex-col gap-2 py-0.5">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-3/5" />
            </div>
            <Skeleton className="h-6 w-20 shrink-0" />
        </div>
    );
};

export default SkeletonRow;
