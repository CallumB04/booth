import type { ReactNode } from "react";
import { cn } from "../../util/cn";
import usePageTitle from "../../hooks/usePageTitle";
import HomePageAIGrid from "./components/HomePageAIGrid";
import HomePageCTA from "./components/HomePageCTA";
import HomePageDemoMockup from "./components/HomePageDemoMockup";
import HomePageHero from "./components/HomePageHero";
import HomePageIntegrations from "./components/HomePageIntegrations";
import HomePageProductFeatures from "./components/HomePageProductFeatures";
import HomePageValueFeatures from "./components/HomePageValueFeatures";

interface HomeSectionProps {
    className?: string;
    id?: string;
    children: ReactNode;
}

// One band of the page: a full-width hairline above, then the shared column.
// Anchored sections stop clear of the fixed navbar.
const HomeSection = ({ className, id, children }: HomeSectionProps) => {
    return (
        <section id={id} className="border-hairline scroll-mt-topbar border-t">
            <div
                className={cn(
                    "mx-auto w-full max-w-6xl px-5 py-24 sm:px-8 lg:py-32",
                    className
                )}
            >
                {children}
            </div>
        </section>
    );
};

const HomePage = () => {
    usePageTitle("booth");

    return (
        <main>
            <HomePageHero />
            <HomeSection className="py-16 lg:py-20">
                <HomePageValueFeatures />
            </HomeSection>
            <HomeSection id="demo">
                <h2 className="sr-only">how it works</h2>
                <HomePageDemoMockup />
            </HomeSection>
            <HomeSection id="product">
                <HomePageProductFeatures />
            </HomeSection>
            <HomeSection id="ai">
                <HomePageAIGrid />
            </HomeSection>
            <HomeSection id="integrations">
                <HomePageIntegrations />
            </HomeSection>
            <HomePageCTA />
        </main>
    );
};

export default HomePage;
