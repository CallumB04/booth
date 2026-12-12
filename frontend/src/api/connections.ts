import { api } from ".";
import { asArray } from "../util/api";

// Models. A connection is one tool booth talks to: where asks come from (chat),
// where tickets go (destination) or what booth reads to learn (source).

export type ConnectionProvider =
    | "slack"
    | "teams"
    | "jira"
    | "linear"
    | "github"
    | "notion"
    | "granola";

export type ConnectionRole = "chat" | "destination" | "source";

export type ConnectionStatus =
    | "pending"
    | "connected"
    | "error"
    | "disconnected";

export const ALL_CONNECTION_PROVIDERS: ConnectionProvider[] = [
    "slack",
    "teams",
    "jira",
    "linear",
    "github",
    "notion",
    "granola",
];

// Provider-specific settings, every key optional
export type ConnectionConfig = {
    site?: string; // jira
    project_key?: string; // jira
    team_key?: string; // linear
    repo?: string; // github, as owner/name
    workspace?: string; // slack, notion
    channel?: string; // slack, teams
};

export type Connection = {
    id: string;
    organisation_id: string;
    provider: ConnectionProvider;
    role: ConnectionRole;
    status: ConnectionStatus;
    config: ConnectionConfig;
    error_message: string | null;
    connected_by: string | null;
    created_at: string; // ISO string
    updated_at: string; // ISO string
};

// API Calls

const base = (orgId: string) => "/v1/organisations/" + orgId + "/connections";

export const fetchConnections = async (orgId: string) => {
    const res = await api.get<Connection[]>(base(orgId));
    return asArray(res.data);
};

// Creates the connection as pending. The role is derived from the provider.
export const createConnection = async (
    orgId: string,
    body: { provider: ConnectionProvider; config?: ConnectionConfig }
) => {
    const res = await api.post<Connection>(base(orgId), body);
    return res.data;
};

// `config` replaces the whole object. A client may set the status to pending
// (retry or reconnect), connected or disconnected. booth never sets connected
// itself, that is the provider's to say.
export const updateConnection = async (
    orgId: string,
    connectionId: string,
    body: {
        config?: ConnectionConfig;
        status?: Exclude<ConnectionStatus, "error">;
    }
) => {
    const res = await api.patch<Connection>(
        base(orgId) + "/" + connectionId,
        body
    );
    return res.data;
};

// Soft delete: the row stays, its status becomes disconnected
export const disconnectConnection = async (
    orgId: string,
    connectionId: string
) => {
    await api.delete(base(orgId) + "/" + connectionId);
};
