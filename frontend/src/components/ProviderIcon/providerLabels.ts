import type { IconProvider } from "./ProviderIcon";

// How each tool is written in the interface, always lowercase
export const PROVIDER_LABELS: Record<IconProvider, string> = {
    slack: "slack",
    teams: "teams",
    discord: "discord",
    jira: "jira",
    linear: "linear",
    github: "github",
    notion: "notion",
    granola: "granola",
};
