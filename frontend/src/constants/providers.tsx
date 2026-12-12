import type {
    ConnectionConfig,
    ConnectionProvider,
    ConnectionRole,
} from "../api/connections";

// One setting of a connection, as the configure form asks for it
export type ProviderField = {
    key: keyof ConnectionConfig;
    label: string;
    placeholder: string;
    help: string; // what booth does with the value
};

export type ProviderInfo = {
    provider: ConnectionProvider;
    role: ConnectionRole;
    blurb: string; // what connecting it is for, one line
    fields: ProviderField[];
};

// Every tool booth can be connected to. The page merges this with the
// organisation's own connection rows, so a tool nobody has connected still
// has a card saying what it would do.
export const PROVIDERS: ProviderInfo[] = [
    {
        provider: "slack",
        role: "chat",
        blurb: "people ask in a channel and booth picks the request up from there.",
        fields: [
            {
                key: "workspace",
                label: "workspace",
                placeholder: "acme-robotics",
                help: "the slack workspace booth listens in.",
            },
            {
                key: "channel",
                label: "channel",
                placeholder: "#requests",
                help: "requests posted here become requests in booth.",
            },
        ],
    },
    {
        provider: "teams",
        role: "chat",
        blurb: "the same, for teams: ask in a channel, booth picks it up.",
        fields: [
            {
                key: "channel",
                label: "channel",
                placeholder: "requests",
                help: "requests posted here become requests in booth.",
            },
        ],
    },
    {
        provider: "jira",
        role: "destination",
        blurb: "approved tickets are created as issues in a jira project.",
        fields: [
            {
                key: "site",
                label: "site",
                placeholder: "acme.atlassian.net",
                help: "your jira address, without https.",
            },
            {
                key: "project_key",
                label: "project key",
                placeholder: "ACME",
                help: "tickets are created in this project.",
            },
        ],
    },
    {
        provider: "linear",
        role: "destination",
        blurb: "approved tickets are created as issues for a linear team.",
        fields: [
            {
                key: "team_key",
                label: "team key",
                placeholder: "ENG",
                help: "tickets are created for this team.",
            },
        ],
    },
    {
        provider: "github",
        role: "destination",
        blurb: "approved tickets are opened as issues on a repository.",
        fields: [
            {
                key: "repo",
                label: "repository",
                placeholder: "acme-robotics/fleet",
                help: "written as owner/name. issues are opened here.",
            },
        ],
    },
    {
        provider: "notion",
        role: "source",
        blurb: "booth reads pages you point it at, for context when drafting.",
        fields: [
            {
                key: "workspace",
                label: "workspace",
                placeholder: "acme wiki",
                help: "the notion workspace booth may read from.",
            },
        ],
    },
    {
        provider: "granola",
        role: "source",
        blurb: "meeting notes arrive as transcripts booth can draft from.",
        fields: [],
    },
];

export const providersByRole = (role: ConnectionRole): ProviderInfo[] =>
    PROVIDERS.filter((p) => p.role === role);

export const providerInfo = (provider: ConnectionProvider): ProviderInfo =>
    PROVIDERS.find((p) => p.provider === provider) ?? PROVIDERS[0];
