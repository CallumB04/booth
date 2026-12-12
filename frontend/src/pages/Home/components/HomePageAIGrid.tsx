import {
    BookOpenIcon,
    FileTextIcon,
    GitBranchIcon,
    InboxIcon,
    MessagesSquareIcon,
    PencilLineIcon,
    type LucideIcon,
} from "lucide-react";
import { cn } from "../../../util/cn";

interface HomePageAIGridProps {
    className?: string;
}

const capabilities: { icon: LucideIcon; title: string; description: string }[] =
    [
        {
            icon: PencilLineIcon,
            title: "simple request",
            description:
                "write a quick message or paste a paragraph. booth extracts any number of tickets, then sorts and assigns them to the correct people.",
        },
        {
            icon: MessagesSquareIcon,
            title: "chat mode",
            description:
                "for complex or messier requests, the chat interface goes back and forth until everything's clear. then writes the tickets in one go.",
        },
        {
            icon: FileTextIcon,
            title: "transcript ingestion",
            description:
                "drop in a granola, notion or pasted meeting transcript. booth extracts the action items as structured tickets, sorting and assigning as normal.",
        },
        {
            icon: InboxIcon,
            title: "smart inbox",
            description:
                "every new ticket gets categorised, prioritised and assigned. uncertain calls go to an approval queue rather than getting assigned wrong.",
        },
        {
            icon: BookOpenIcon,
            title: "knowledge base",
            description:
                "every conversation, ticket and integration becomes searchable context. the AI uses it to write better tickets and assign more accurately over time.",
        },
        {
            icon: GitBranchIcon,
            title: "github-aware",
            description:
                "booth knows your repos. it can suggest where in the codebase a fix might live, link tickets to the right files, and sync with github issues both directions.",
        },
    ];

// The heading stays put on the left while the six capabilities scroll past as
// a ruled definition list
const HomePageAIGrid = ({ className }: HomePageAIGridProps) => {
    return (
        <div
            className={cn(
                "grid grid-cols-1 gap-x-8 gap-y-12 lg:grid-cols-12",
                className
            )}
        >
            <div className="lg:col-span-4">
                <div className="lg:sticky lg:top-[calc(var(--topbar-height)+3rem)]">
                    <h2 className="text-h3 sm:text-h2 type-heading text-balance">
                        an AI that actually knows your company
                    </h2>
                    <p className="text-fg-muted text-body mt-5 max-w-[44ch] text-pretty">
                        every ticket, every conversation, and every external
                        resource you import becomes part of your company's
                        context. booth uses it to improve sorting, write better
                        tickets and assign them to the right people
                    </p>
                </div>
            </div>

            <dl className="border-hairline divide-hairline divide-y border-y lg:col-span-7 lg:col-start-6">
                {capabilities.map(({ icon: Icon, title, description }) => (
                    <div
                        key={title}
                        className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-y-1.5 py-6 sm:grid-cols-[1.75rem_11rem_minmax(0,1fr)] sm:items-baseline sm:py-7"
                    >
                        <Icon
                            size={16}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="text-forest-text mt-1 sm:translate-y-0.5 sm:self-baseline"
                        />
                        <dt className="text-lead font-medium">{title}</dt>
                        <dd className="text-fg-muted text-body measure col-start-2 text-pretty sm:col-start-3">
                            {description}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
};

export default HomePageAIGrid;
