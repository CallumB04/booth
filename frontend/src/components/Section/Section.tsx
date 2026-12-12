import type { ReactNode } from "react";
import { cn } from "../../util/cn";

interface SectionProps {
    className?: string;
    contentClassName?: string; // div containing the section contents
    children: ReactNode;
    label: string;
    action?: ReactNode; // control pinned to the right of the heading
}

const Section = ({
    className,
    contentClassName,
    children,
    label,
    action,
}: SectionProps) => {
    return (
        <section className={cn("space-y-4", className)}>
            {/* Section header, hairline runs out to the edge */}
            <div className="flex items-center gap-3">
                <h2 className="text-fg-muted text-small lowercase">{label}</h2>
                <div className="bg-hairline h-px flex-1" />
                {action}
            </div>
            {/* Section contents, underneath header and hairline */}
            <div className={cn("space-y-4", contentClassName)}>{children}</div>
        </section>
    );
};

export default Section;
