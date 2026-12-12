import type { ReactNode } from "react";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { cn } from "../../../util/cn";
import AskCard from "../../../components/AskCard/AskCard";
import ProviderIcon, {
    type IconProvider,
} from "../../../components/ProviderIcon/ProviderIcon";
import StatusTag from "../../../components/StatusTag/StatusTag";
import HomePageSectionIntro from "./HomePageSectionIntro";

interface HomePageProductFeaturesProps {
    className?: string;
}

interface FeatureProps {
    className?: string;
    title: string;
    description: string;
    children: ReactNode; // the small artefact that shows it
}

// One of the four things booth does. Sits straight on the page under a
// hairline, the artefact pinned to the bottom so a row's pair lines up.
const Feature = ({ className, title, description, children }: FeatureProps) => {
    return (
        <article
            className={cn(
                "border-hairline flex flex-col border-t pt-6",
                className
            )}
        >
            <h3 className="text-h4 type-heading">{title}</h3>
            <p className="text-fg-muted text-body mt-2 max-w-[54ch] text-pretty">
                {description}
            </p>
            <div className="mt-auto pt-8">{children}</div>
        </article>
    );
};

interface MachineRowsProps {
    children: ReactNode;
}

// A short stack of spec lines on ink, the machine side in miniature
const MachineRows = ({ children }: MachineRowsProps) => {
    return (
        <ul className="surface-ink grid-hairline border-hairline-strong divide-hairline rounded-machine text-small divide-y border font-mono">
            {children}
        </ul>
    );
};

const assignments: { type: string; owner: string; review?: boolean }[] = [
    { type: "bug", owner: "@callum" },
    { type: "feature", owner: "@kacper" },
    { type: "needs review", owner: "unassigned", review: true },
];

const tools: { provider: IconProvider; name: string; use: string }[] = [
    { provider: "github", name: "github", use: "import + export" },
    { provider: "notion", name: "notion", use: "knowledge base" },
    { provider: "slack", name: "slack", use: "bot for requests" },
];

const patterns = [
    { subject: "mobile bug", owner: "@callum" },
    { subject: "billing issue", owner: "@kacper" },
    { subject: "api docs", owner: "@kat" },
];

const HomePageProductFeatures = ({
    className,
}: HomePageProductFeaturesProps) => {
    return (
        <div className={className}>
            <HomePageSectionIntro title="what booth actually does">
                helps translate non-technical requests into straight-forward
                technical solutions
            </HomePageSectionIntro>

            <div className="mt-16 grid grid-cols-1 gap-x-12 gap-y-16 lg:mt-24 lg:grid-cols-12 lg:gap-y-20">
                <Feature
                    className="lg:col-span-7"
                    title="any way they want to ask"
                    description="a paragraph, a meeting transcript, a message to the booth bot, or a back and forth chat. all of them turn into structured tickets."
                >
                    <AskCard
                        footer={
                            <p className="text-forest-text text-small flex items-center gap-1.5 font-medium">
                                <ArrowRightIcon
                                    size={12}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                2 tickets
                            </p>
                        }
                    >
                        the dashboard is broken on mobile and the export is slow
                        with big datasets
                    </AskCard>
                </Feature>

                <Feature
                    className="lg:col-span-5"
                    title="the smart inbox does the assigning"
                    description="every new ticket gets categorised, prioritised, and assigned to whoever can pick it up. when booth isn't sure, it queues for approval rather than guessing."
                >
                    <MachineRows>
                        {assignments.map((row) => (
                            <li
                                key={row.owner}
                                className="flex h-11 items-center justify-between gap-4 px-4"
                            >
                                {row.review ? (
                                    <StatusTag status="needs_review" />
                                ) : (
                                    <span>{row.type}</span>
                                )}
                                <span
                                    className={cn(
                                        row.review && "text-fg-muted"
                                    )}
                                >
                                    {row.owner}
                                </span>
                            </li>
                        ))}
                    </MachineRows>
                </Feature>

                <Feature
                    className="lg:col-span-5"
                    title="fits the tools you already use"
                    description="supports many integrations with tools you are comfortable with. includes imports and exports, knowledge base embedding, external booth bots for requests, etc."
                >
                    <ul className="border-hairline divide-hairline text-body divide-y border-y">
                        {tools.map((tool) => (
                            <li
                                key={tool.provider}
                                className="flex h-11 items-center gap-3"
                            >
                                <ProviderIcon
                                    provider={tool.provider}
                                    size={14}
                                    bare
                                />
                                <span className="font-medium">{tool.name}</span>
                                <span className="text-fg-muted ml-auto">
                                    {tool.use}
                                </span>
                            </li>
                        ))}
                        <li className="text-fg-muted flex h-11 items-center pl-6.5">
                            and more
                        </li>
                    </ul>
                </Feature>

                <Feature
                    className="lg:col-span-7"
                    title="gets smarter the more you use it"
                    description="booth understands your team's patterns, who handles what, how you write tickets, what priority means to you. assignments and suggestions improve over time as booth learns."
                >
                    <MachineRows>
                        {patterns.map((row) => (
                            <li
                                key={row.subject}
                                className="flex h-11 items-center gap-3 px-4"
                            >
                                <span>{row.subject}</span>
                                <ArrowRightIcon
                                    size={12}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                    className="text-fg-faint shrink-0"
                                />
                                <span>{row.owner}</span>
                                <span className="text-forest-text ml-auto flex items-center gap-1.5">
                                    <CheckIcon
                                        size={12}
                                        strokeWidth={2.25}
                                        aria-hidden="true"
                                    />
                                    assigned
                                </span>
                            </li>
                        ))}
                    </MachineRows>
                </Feature>
            </div>
        </div>
    );
};

export default HomePageProductFeatures;
