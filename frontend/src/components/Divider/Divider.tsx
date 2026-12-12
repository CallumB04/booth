import { cn } from "../../util/cn";

type DividerDirection = "horizontal" | "vertical";

interface DividerProps {
    className?: string;
    direction?: DividerDirection;
}

const Divider = ({ className, direction = "horizontal" }: DividerProps) => {
    return (
        <div
            className={cn(
                "bg-hairline",
                direction === "horizontal" && "h-px w-full",
                direction === "vertical" && "h-5 w-px",
                className
            )}
        />
    );
};

export default Divider;
