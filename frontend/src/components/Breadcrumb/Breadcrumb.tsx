import { Fragment } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../util/cn";

export type BreadcrumbItem = string | { label: string; to: string };

interface BreadcrumbProps {
    className?: string;
    items: BreadcrumbItem[]; // root first, the current page last
}

// Trail shown at the left of the topbar. The last item is the current page;
// an earlier item given a `to` is a way back up. The current page keeps its
// own case, since it may be a stored name such as a request's title.
const Breadcrumb = ({ className, items }: BreadcrumbProps) => {
    return (
        <nav
            aria-label="breadcrumb"
            className={cn(
                "text-small flex min-w-0 items-center gap-2 lowercase",
                className
            )}
        >
            {items.map((item, index) => {
                const isLeaf = index === items.length - 1;
                const label = typeof item === "string" ? item : item.label;
                const to = typeof item === "string" ? undefined : item.to;

                return (
                    <Fragment key={index}>
                        {index > 0 && (
                            <span aria-hidden="true" className="text-fg-faint">
                                /
                            </span>
                        )}
                        {isLeaf ? (
                            <span
                                aria-current="page"
                                title={label}
                                className="text-fg truncate font-medium normal-case"
                            >
                                {label}
                            </span>
                        ) : to ? (
                            <Link
                                to={to}
                                className="text-fg-muted hover:text-fg rounded-machine shrink-0 transition-colors duration-(--dur-instant)"
                            >
                                {label}
                            </Link>
                        ) : (
                            <span className="text-fg-muted shrink-0">
                                {label}
                            </span>
                        )}
                    </Fragment>
                );
            })}
        </nav>
    );
};

export default Breadcrumb;
