import type { RequestListFilters } from "./requests";
import type { TicketListFilters } from "./tickets";

// Every cache key in one place. The first two parts of each org-scoped key are
// the resource and the organisation id, so ["tickets", orgId] matches every
// ticket list whatever its filters.
export const qk = {
    organisations: (userId: string | undefined) => ["organisations", userId],
    members: (orgId: string) => ["members", orgId],
    invites: (orgId: string) => ["invites", orgId],
    settings: (orgId: string) => ["settings", orgId],
    teams: (orgId: string) => ["teams", orgId],
    teamMembers: (orgId: string, teamId: string) => [
        "teams",
        orgId,
        teamId,
        "members",
    ],
    requestsAll: (orgId: string) => ["requests", orgId],
    requests: (orgId: string, filters: RequestListFilters) => [
        "requests",
        orgId,
        filters,
    ],
    requestAll: (orgId: string) => ["request", orgId],
    request: (orgId: string, requestId: string) => [
        "request",
        orgId,
        requestId,
    ],
    ticketsAll: (orgId: string) => ["tickets", orgId],
    tickets: (orgId: string, filters: TicketListFilters) => [
        "tickets",
        orgId,
        filters,
    ],
    ticket: (orgId: string, ticketId: string) => ["ticket", orgId, ticketId],
    ticketByKey: (orgId: string, key: string) => [
        "ticket",
        orgId,
        "by-key",
        key,
    ],
    knowledge: (orgId: string) => ["knowledge", orgId],
    connections: (orgId: string) => ["connections", orgId],
};
