import { useState } from "react";
import { CheckIcon } from "lucide-react";
import { cn } from "../../../util/cn";
import Button from "../../../components/Button/Button";
import CountBadge from "../../../components/CountBadge/CountBadge";
import Navigator from "../../../components/Navigator/Navigator";
import SpecCard from "../../../components/SpecCard/SpecCard";

interface HomePageDemoMockupProps {
    className?: string;
}

type DemoView = "new request" | "inbox";

type Turn = { speaker: "you" | "booth"; text: string };

const conversation: Turn[] = [
    {
        speaker: "you",
        text: "one of our clients just told me the new dashboard is broken on mobile, and the report export is really slow with bigger datasets. can we fix both?",
    },
    {
        speaker: "booth",
        text: "got it, two separate issues. for the mobile dashboard, are they seeing layout breaks, things missing, or errors?",
    },
    {
        speaker: "you",
        text: "layout. buttons overlap and charts get cut off",
    },
    {
        speaker: "booth",
        text: "noted. and for export, slow at all sizes or only on larger ones?",
    },
    {
        speaker: "you",
        text: "only bigger ones. sometimes takes minutes",
    },
    {
        speaker: "booth",
        text: "perfect. drafting two tickets now. anything else from this?",
    },
    {
        speaker: "you",
        text: "yeah, a few people asked if they can favourite reports",
    },
];

const TICKET_COUNT = 3;

// The product in one frame: the conversation on the left, what it became on
// the right. From lg both sit side by side, below that the tabs switch.
const HomePageDemoMockup = ({ className }: HomePageDemoMockupProps) => {
    const [view, setView] = useState<DemoView>("new request");

    return (
        <div
            className={cn(
                "border-hairline bg-surface rounded-card overflow-hidden border",
                className
            )}
        >
            {/* Small screens: one pane at a time */}
            <div className="border-hairline border-b p-3 lg:hidden">
                <Navigator
                    aria-label="demo view"
                    activeLabel={view}
                    options={[
                        { label: "new request" },
                        { label: "inbox", count: TICKET_COUNT },
                    ]}
                    onChange={(option) => setView(option.label as DemoView)}
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[7fr_5fr]">
                {/* The conversation */}
                <div
                    className={cn(
                        "flex-col p-5 sm:p-8 lg:flex lg:p-10",
                        view === "new request" ? "flex" : "hidden"
                    )}
                >
                    <h3 className="text-small mb-8 hidden font-medium lg:block">
                        new request
                    </h3>

                    <ol className="flex flex-col gap-5">
                        {conversation.map((turn) => (
                            <li
                                key={turn.text}
                                className="grid grid-cols-[3rem_minmax(0,1fr)] items-baseline"
                            >
                                <span
                                    className={cn(
                                        "text-meta",
                                        turn.speaker === "booth"
                                            ? "text-forest-text font-medium"
                                            : "text-fg-muted"
                                    )}
                                >
                                    {turn.speaker}
                                </span>
                                <p
                                    className={cn(
                                        "text-body sm:text-lead max-w-[56ch] text-pretty",
                                        turn.speaker === "booth" &&
                                            "text-fg-muted"
                                    )}
                                >
                                    {turn.text}
                                </p>
                            </li>
                        ))}
                    </ol>

                    <div className="border-hairline mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-5 sm:pl-12 lg:mt-auto">
                        <p className="text-body flex items-center gap-2">
                            <CheckIcon
                                size={14}
                                strokeWidth={2.25}
                                aria-hidden="true"
                                className="text-brand shrink-0"
                            />
                            created {TICKET_COUNT} tickets in the smart inbox
                        </p>
                        <Button
                            variant="tonal"
                            size="sm"
                            className="lg:hidden"
                            onClick={() => setView("inbox")}
                        >
                            view the inbox
                        </Button>
                    </div>
                </div>

                {/* What it became */}
                <div
                    className={cn(
                        "border-hairline bg-surface-sunken flex-col p-5 sm:p-8 lg:flex lg:border-l",
                        view === "inbox" ? "flex" : "hidden"
                    )}
                >
                    <h3 className="text-small mb-8 hidden items-center gap-2 font-medium lg:flex">
                        inbox
                        <CountBadge>{TICKET_COUNT}</CountBadge>
                    </h3>

                    <div className="flex flex-col gap-3">
                        <SpecCard
                            id="ACM-2041"
                            title="fix dashboard responsiveness on mobile (button overlap, chart clipping)"
                            type="bug"
                            priority="medium"
                            owner="@callum"
                            status="draft"
                        />
                        <SpecCard
                            id="ACM-2042"
                            title="investigate export performance for large datasets"
                            type="bug"
                            priority="medium"
                            owner="@kacper"
                            status="draft"
                        />
                        <SpecCard
                            id="ACM-2043"
                            title="add favourite reports feature"
                            type="feature"
                            priority="low"
                            owner="unassigned"
                            status="needs_review"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HomePageDemoMockup;
