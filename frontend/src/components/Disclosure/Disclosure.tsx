import { useId, useState, type ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "../../util/cn";

interface DisclosureProps {
    className?: string;
    contentClassName?: string;
    children: ReactNode;
    label: ReactNode;
    open?: boolean; // controlled, pass with onToggle
    defaultOpen?: boolean;
    onToggle?: (open: boolean) => void;
}

// Shows and hides optional detail under a text button, e.g. "add a logo" or
// "show full transcript"
const Disclosure = ({
    className,
    contentClassName,
    children,
    label,
    open,
    defaultOpen,
    onToggle,
}: DisclosureProps) => {
    const [internalOpen, setInternalOpen] = useState<boolean>(
        defaultOpen ?? false
    );
    const contentId = useId();

    const isOpen = open ?? internalOpen;

    const toggle = () => {
        setInternalOpen(!isOpen);
        if (onToggle) onToggle(!isOpen);
    };

    return (
        <div className={className}>
            <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={contentId}
                onClick={toggle}
                className="text-fg-muted hover:text-fg text-small rounded-machine flex w-max cursor-pointer items-center gap-1 lowercase transition-colors duration-(--dur-instant)"
            >
                <ChevronRightIcon
                    size={16}
                    className={cn(
                        "-ml-1 shrink-0 transition-transform duration-(--dur-quick)",
                        isOpen && "rotate-90"
                    )}
                />
                {label}
            </button>
            {isOpen && (
                <div id={contentId} className={cn("pt-3", contentClassName)}>
                    {children}
                </div>
            )}
        </div>
    );
};

export default Disclosure;
