import Skeleton from "../../components/Skeleton/Skeleton";
import SkeletonRow from "../../components/Skeleton/SkeletonRow";

// Holds the shape of a page while the session or the organisations resolve.
// The rail and topbar are already on screen around it, so this is the page
// body only: a title, a toolbar and a panel of rows.
const AppShellSkeleton = () => {
    return (
        <div
            role="status"
            aria-label="loading"
            className="mx-auto w-full max-w-270 space-y-5 p-6 pb-14 sm:px-8 sm:pt-8"
        >
            <Skeleton className="h-8 w-44" />
            <div className="flex items-center justify-between gap-6">
                <Skeleton className="h-9 w-64" />
                <Skeleton className="h-9 w-32" />
            </div>
            <div className="border-hairline bg-surface rounded-card overflow-hidden border">
                {Array.from({ length: 6 }, (_, index) => (
                    <SkeletonRow key={index} />
                ))}
            </div>
        </div>
    );
};

export default AppShellSkeleton;
