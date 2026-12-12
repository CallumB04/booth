import { cn } from "../../util/cn";

interface SkeletonProps {
    className?: string;
    width?: number | string;
    height?: number | string;
}

// A block that holds the place of content still loading. A slow pulse, no
// shimmer. Size it with classes or the width and height props.
const Skeleton = ({ className, width, height }: SkeletonProps) => {
    return (
        <span
            aria-hidden="true"
            className={cn("skeleton block h-4", className)}
            style={{ width, height }}
        />
    );
};

export default Skeleton;
