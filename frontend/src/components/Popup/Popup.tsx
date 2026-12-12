import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "../../util/cn";
import PopupTitle from "./PopupTitle";
import PopupDescription from "./PopupDescription";
import { XIcon } from "lucide-react";

type PopupHeaderIcon = {
    icon: ReactNode;
    bgClassName?: string;
};

interface PopupProps {
    className?: string; // the padded panel, set widths here
    children?: ReactNode;
    title: string;
    description?: string;
    headerIcon?: PopupHeaderIcon; // goes before title and description
    capitalizeHeader?: boolean; // dont set title and description to lowercase
    preventClose?: boolean; // stop popup being closed by Escape, clicking outside or the close icon
    closePopup?: () => void;
}

// Modal dialog. Opened with showModal(), so the browser traps focus, makes the
// page behind it inert, closes on Escape and hands focus back afterwards. The
// scrim is the dialog's ::backdrop.
const Popup = ({
    className,
    children,
    title,
    description,
    headerIcon,
    capitalizeHeader,
    preventClose,
    closePopup,
}: PopupProps) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (!dialog.open) dialog.showModal();

        // showModal focuses the first control, which is the close button.
        // React's own autoFocus cannot help, it runs while the dialog is
        // still closed. Controls mark themselves with data-autofocus instead.
        dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();

        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            className="bg-float-bg border-float-border rounded-card shadow-dialog float-enter text-fg m-auto max-w-[calc(100vw-2rem)] overflow-visible border p-0"
            // Escape: the dialog stays mounted until the parent removes it
            onCancel={(e) => {
                e.preventDefault();
                if (closePopup && !preventClose) closePopup();
            }}
            // a press that lands on the dialog element itself is on the backdrop
            onMouseDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (closePopup && !preventClose) closePopup();
            }}
        >
            <div
                className={cn("flex max-w-full flex-col gap-5 p-6", className)}
            >
                {/* Popup Header */}
                <div className="flex w-full justify-between gap-8">
                    <span className="flex gap-3.5">
                        {/* Header Icon (optional) */}
                        {headerIcon && (
                            <div
                                className={cn(
                                    "bg-mint text-forest-text rounded-control flex size-10 shrink-0 items-center justify-center",
                                    headerIcon.bgClassName
                                )}
                            >
                                {headerIcon.icon}
                            </div>
                        )}
                        {/* Title and Description */}
                        <span className="flex flex-col gap-1">
                            <PopupTitle
                                id={titleId}
                                capitalize={capitalizeHeader}
                            >
                                {title}
                            </PopupTitle>
                            {description && (
                                <PopupDescription capitalize={capitalizeHeader}>
                                    {description}
                                </PopupDescription>
                            )}
                        </span>
                    </span>
                    {/* Close Popup Icon */}
                    {!preventClose && (
                        <button
                            type="button"
                            aria-label="close"
                            className="text-fg-faint hover:text-fg rounded-control -mt-1 -mr-1 flex size-7 shrink-0 cursor-pointer items-center justify-center transition-colors duration-(--dur-instant)"
                            onClick={closePopup}
                        >
                            <XIcon size={16} />
                        </button>
                    )}
                </div>
                {/* Popup Contents */}
                {children}
            </div>
        </dialog>
    );
};

export default Popup;
