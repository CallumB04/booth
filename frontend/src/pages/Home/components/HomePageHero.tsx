import { cn } from "../../../util/cn";
import AskCard, { AskMark } from "../../../components/AskCard/AskCard";
import Button from "../../../components/Button/Button";
import SpecCard from "../../../components/SpecCard/SpecCard";
import TranslateStage from "../../../components/TranslateStage/TranslateStage";
import HomePageStartButton from "./HomePageStartButton";
import { HOME_BUTTON_SIZE } from "./homeButton";

interface HomePageHeroProps {
    className?: string;
}

// The headline, then the page's one piece of motion: an ask on paper turning
// into two specs on ink. Everything is laid out from the first paint, so the
// stage plays without moving anything around it.
const HomePageHero = ({ className }: HomePageHeroProps) => {
    return (
        <section className={cn("pt-topbar", className)}>
            <div className="mx-auto w-full max-w-6xl px-5 pt-14 pb-20 sm:px-8 sm:pt-20 lg:pt-28 lg:pb-28">
                <div className="grid grid-cols-1 lg:grid-cols-12">
                    <h1 className="text-h2 sm:text-h1 lg:text-display xl:text-display-lg type-display lg:col-span-9">
                        the AI-powered ticket system for cross-functional teams.
                    </h1>

                    <div className="mt-7 lg:col-span-7 lg:mt-9">
                        <p className="text-fg-muted text-lead max-w-[58ch] text-pretty">
                            organisations with cross-functional teams are always
                            asking engineers for things in their own way. booth
                            translates these non-technical requests into
                            technical solutions - creating structured tickets,
                            and assigning them to the correct people.
                        </p>

                        <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                            <HomePageStartButton className="w-full sm:w-max" />
                            <a
                                href="#demo"
                                className="rounded-control block w-full sm:w-max"
                            >
                                <Button
                                    variant="secondary"
                                    tabIndex={-1}
                                    className={cn(HOME_BUTTON_SIZE, "w-full")}
                                >
                                    see how it works
                                </Button>
                            </a>
                        </div>

                        <p className="text-fg-muted text-small mt-4">
                            free for the first 10 users, no card needed
                        </p>
                    </div>
                </div>

                <TranslateStage
                    className="mt-16 lg:mt-24"
                    ask={
                        <AskCard
                            author="callum"
                            source="slack"
                            time="2m ago"
                            className="h-full justify-between gap-10 p-6 lg:p-7"
                        >
                            <span className="text-h4 sm:text-h3 block leading-[1.3] tracking-tight text-balance">
                                the dashboard is{" "}
                                <AskMark step={0}>broken on mobile</AskMark> and
                                the <AskMark step={1}>export is slow</AskMark>{" "}
                                with <AskMark step={2}>big datasets</AskMark>
                            </span>
                        </AskCard>
                    }
                    specs={[
                        <SpecCard
                            id="ACM-104"
                            title="fix dashboard layout on mobile"
                            type="bug"
                            priority="high"
                            owner="@callum"
                            status="draft"
                            confidence={0.92}
                        />,
                        <SpecCard
                            id="ACM-105"
                            title="investigate export performance on large datasets"
                            type="perf"
                            priority="medium"
                            owner="@kacper"
                            status="draft"
                            confidence={0.88}
                        />,
                    ]}
                />
            </div>
        </section>
    );
};

export default HomePageHero;
