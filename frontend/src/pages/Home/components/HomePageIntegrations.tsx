import HomePageSectionIntro from "./HomePageSectionIntro";
import IntegrationsDiagram from "./IntegrationsDiagram";

interface HomePageIntegrationsProps {
    className?: string;
}

const groups = [
    {
        label: "chat tools",
        role: "create requests",
        tools: ["slack", "teams", "discord"],
        description:
            "DM the booth bot or @mention it in any channel. it'll create the request right there and drop the tickets straight in your inbox.",
    },
    {
        label: "meetings & docs",
        role: "knowledge base",
        tools: ["granola", "notion"],
        description:
            "pull meeting transcripts and import documentation. booth extracts action items as tickets and uses the rest as searchable knowledge.",
    },
    {
        label: "task management",
        role: "import & export",
        tools: ["jira", "linear", "github"],
        description:
            "two-way import and export for teams that already rely on another source of truth.",
    },
];

const HomePageIntegrations = ({ className }: HomePageIntegrationsProps) => {
    return (
        <div className={className}>
            <HomePageSectionIntro title="fits inside the tools your team already uses">
                create requests from external chat tools, pull notes from your
                meetings, and sync the resulting tickets to wherever your team
                tracks work
            </HomePageSectionIntro>

            <div className="mt-16 lg:mt-24">
                <IntegrationsDiagram
                    variant="wide"
                    className="hidden lg:block"
                />
                <IntegrationsDiagram
                    variant="horizontal"
                    className="hidden md:block lg:hidden"
                />
                <IntegrationsDiagram
                    variant="vertical"
                    className="mx-auto max-w-sm md:hidden"
                />
            </div>

            <div className="mt-16 grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-3 lg:mt-24">
                {groups.map((group) => (
                    <div
                        key={group.label}
                        className="border-hairline border-t pt-5"
                    >
                        <div className="flex items-baseline justify-between gap-x-4 md:flex-col lg:flex-row">
                            <h3 className="text-lead font-medium">
                                {group.label}
                            </h3>
                            <span className="text-fg-muted text-small">
                                {group.role}
                            </span>
                        </div>
                        <p className="text-body mt-1">
                            {group.tools.join(", ")}
                        </p>
                        <p className="text-fg-muted text-small mt-4 max-w-[44ch] text-pretty">
                            {group.description}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default HomePageIntegrations;
