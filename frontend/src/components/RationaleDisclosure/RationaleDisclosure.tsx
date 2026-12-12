import type { ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "../../util/cn";

interface RationaleDisclosureProps {
    className?: string;
    children: ReactNode;
    summary?: ReactNode;
    defaultOpen?: boolean;
}

// booth's reasoning for a draft, closed until asked for. A native <details>,
// so it works without script. The body is sans even on ink: the reasoning is
// written for a person.
const RationaleDisclosure = ({
    className,
    children,
    summary = "why booth chose this",
    defaultOpen,
}: RationaleDisclosureProps) => {
    return (
        <details
            className={cn("group font-sans", className)}
            open={defaultOpen}
        >
            <summary className="text-fg-muted hover:text-fg text-small rounded-machine flex w-max items-center gap-1 transition-colors duration-(--dur-instant)">
                <ChevronRightIcon
                    size={16}
                    className="-ml-1 shrink-0 transition-transform duration-(--dur-quick) group-open:rotate-90"
                />
                {summary}
            </summary>
            <div className="text-fg-muted text-small measure pt-2 pl-4 leading-relaxed">
                {children}
            </div>
        </details>
    );
};

export default RationaleDisclosure;
