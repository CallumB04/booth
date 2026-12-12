import { cn } from "../../../util/cn";
import Button from "../../../components/Button/Button";
import HomePageStartButton from "./HomePageStartButton";
import { HOME_BUTTON_SIZE } from "./homeButton";

interface HomePageCTAProps {
    className?: string;
}

// The page ends on the machine's material: one full-bleed band of ink with the
// hairline grid, the only coloured band on the page
const HomePageCTA = ({ className }: HomePageCTAProps) => {
    return (
        <section className={cn("surface-ink grid-hairline", className)}>
            <div className="mx-auto w-full max-w-6xl px-5 py-24 sm:px-8 lg:py-28">
                <div className="max-w-3xl">
                    <h2 className="text-h1 sm:text-display lg:text-display-lg type-display">
                        stop translating. start building.
                    </h2>
                    <p className="text-fg-muted text-lead mt-7 max-w-[56ch] text-pretty">
                        your engineers spend hours every week trying to decipher
                        what other teams actually need. booth handles that part
                        for them, so they can spend their time on building.
                    </p>
                    <div className="mt-9 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <HomePageStartButton
                            variant="inverse"
                            className="w-full sm:w-max"
                        />
                        <Button
                            variant="ghost"
                            className={cn(HOME_BUTTON_SIZE, "w-full sm:w-max")}
                        >
                            book a demo
                        </Button>
                    </div>
                    <p className="text-fg-muted text-small mt-4">
                        free for the first 10 users, no card needed
                    </p>
                </div>
            </div>
        </section>
    );
};

export default HomePageCTA;
