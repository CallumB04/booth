import type { ReactNode } from "react";
import { cn } from "../../util/cn";
import PageHeader from "./PageHeader";

interface PageProps {
    className?: string;
    children?: ReactNode;
    title?: ReactNode; // free-form so a title can hold a stored value at its own case
    titleAction?: ReactNode; // the page's one primary action, level with the title
    navigation?: ReactNode; // tabs and filters, sit under the header on the left
    actions?: ReactNode; // lesser controls, on the right of the same row
    actionsClassName?: string; // e.g. to hide the group where it has nothing to show
}

// Padded page body, rendered inside the app shell's scroll area. Every page in
// the app shares this one column so they all line up with each other. The
// title row holds the title and, at most, the page's one primary action;
// navigation, filters and lesser actions go in the row beneath it.
const Page = ({
    className,
    children,
    title,
    titleAction,
    navigation,
    actions,
    actionsClassName,
}: PageProps) => {
    return (
        <div
            className={cn(
                "mx-auto w-full max-w-270 space-y-5 px-4 pt-5 pb-14 sm:px-8 sm:pt-8",
                className
            )}
        >
            {/* Header */}
            {title &&
                (titleAction ? (
                    <div className="flex items-start justify-between gap-4">
                        <PageHeader className="min-w-0">{title}</PageHeader>
                        <div className="flex shrink-0 items-center gap-2.5">
                            {titleAction}
                        </div>
                    </div>
                ) : (
                    <PageHeader>{title}</PageHeader>
                ))}

            {/* Navigation on the left, calls to action on the right */}
            {(navigation || actions) && (
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                        {navigation}
                    </div>
                    {actions && (
                        <div
                            className={cn(
                                "flex max-w-full min-w-0 shrink-0 items-center gap-2.5 max-sm:w-full",
                                actionsClassName
                            )}
                        >
                            {actions}
                        </div>
                    )}
                </div>
            )}

            {children}
        </div>
    );
};

export default Page;
