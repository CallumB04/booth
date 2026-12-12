import { cn } from "../../../util/cn";

interface HomePageSectionIntroProps {
    className?: string;
    title: string;
    children: string; // the sentence under the heading
}

// A section's heading and the sentence under it. Left-aligned and stacked, or
// split across the grid from lg up so the sentence sits on the heading's
// last line.
const HomePageSectionIntro = ({
    className,
    title,
    children,
}: HomePageSectionIntroProps) => {
    return (
        <div
            className={cn(
                "grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-12 lg:items-end",
                className
            )}
        >
            <h2 className="text-h3 sm:text-h2 lg:text-h1 type-heading text-balance lg:col-span-6">
                {title}
            </h2>
            <p className="text-fg-muted text-lead max-w-[52ch] text-pretty lg:col-span-5 lg:col-start-8 lg:pb-1.5">
                {children}
            </p>
        </div>
    );
};

export default HomePageSectionIntro;
