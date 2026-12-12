import type { Connection } from "../../api/connections";

// The four things that take an organisation from empty to working. Pure, so
// the rule for "done" is tested rather than argued about.

export type SetupItemKey = "destination" | "invite" | "teach" | "request";

export type SetupItem = {
    key: SetupItemKey;
    label: string; // the action, as a button would say it
    detail: string; // why it matters, one line
    to: string; // where it is done
    done: boolean;
};

export type SetupInput = {
    connections: Pick<Connection, "role" | "status">[];
    memberCount: number;
    inviteCount: number; // invites not yet accepted
    knowledgeCount: number;
    requestCount: number;
};

export type SetupProgress = {
    items: SetupItem[];
    done: number;
    total: number;
    complete: boolean;
    next: SetupItem | undefined; // the first thing still to do
};

export const KNOWLEDGE_TARGET = 3;

export const computeSetupProgress = (input: SetupInput): SetupProgress => {
    // a pending destination counts: it can already be configured and chosen
    const hasDestination = input.connections.some(
        (c) =>
            c.role === "destination" &&
            (c.status === "connected" || c.status === "pending")
    );

    const items: SetupItem[] = [
        {
            key: "destination",
            label: "connect a destination",
            detail: "where approved tickets go: jira, linear or github.",
            to: "/connections",
            done: hasDestination,
        },
        {
            key: "invite",
            label: "invite a teammate",
            detail: "someone to ask, or someone to review what booth drafts.",
            to: "/settings/members",
            done: input.memberCount > 1 || input.inviteCount > 0,
        },
        {
            key: "teach",
            label: `teach booth ${KNOWLEDGE_TARGET} things`,
            detail: "your words, your people and your rules make drafts land with the right owner.",
            to: "/knowledge/terms",
            done: input.knowledgeCount >= KNOWLEDGE_TARGET,
        },
        {
            key: "request",
            label: "send a first request",
            detail: "say what you need the way you would in chat.",
            to: "/new",
            done: input.requestCount > 0,
        },
    ];

    const done = items.filter((item) => item.done).length;
    return {
        items,
        done,
        total: items.length,
        complete: done === items.length,
        next: items.find((item) => !item.done),
    };
};
