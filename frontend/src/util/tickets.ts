import type { Connection } from "../api/connections";
import { PROVIDER_LABELS } from "../components/ProviderIcon/providerLabels";

// A ticket's key is booth's own: the organisation's prefix and a number that
// counts up per organisation, ACM-142, issued by the server (ticket.key). The
// destination's key (Jira's ACME-375) is a different thing, see TrackerLink.

// A prefix as the server accepts it: 2 to 5 letters or digits, starting with a
// letter. Checked as typed, after uppercasing.
export const TICKET_PREFIX_PATTERN = /^[A-Z][A-Z0-9]{1,4}$/;

// Uppercases and strips what can't be in a prefix, as the person types
export const cleanTicketPrefix = (raw: string): string =>
    raw
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 5);

// Why a prefix would be refused, or "" when it is fine
export const ticketPrefixProblem = (prefix: string): string => {
    if (prefix.length < 2) return "use at least 2 letters or digits.";
    if (!/^[A-Z]/.test(prefix)) return "start with a letter.";
    if (!TICKET_PREFIX_PATTERN.test(prefix)) {
        return "use up to 5 letters or digits.";
    }
    return "";
};

// Whether what was typed looks like a ticket key, "acm-12" or "ACM-12". The
// result is the key in its canonical form, or null.
export const asTicketKey = (text: string): string | null => {
    const match = /^\s*([a-z][a-z0-9]{1,4})-([0-9]{1,9})\s*$/i.exec(text);
    if (!match || Number(match[2]) <= 0) return null;
    return `${match[1].toUpperCase()}-${Number(match[2])}`;
};

// "jira (ACME)": the tool, and where in it tickets land if that is configured
export const destinationLabel = (connection: Connection): string => {
    const { project_key, team_key, repo } = connection.config;
    const target = project_key ?? team_key ?? repo;
    const name = PROVIDER_LABELS[connection.provider];
    return target ? `${name} (${target})` : name;
};

// Destinations a ticket can be pointed at. A pending one counts: booth cannot
// finish authorising yet, but the choice is still worth recording.
export const selectableDestinations = (
    connections: Connection[] | undefined
): Connection[] =>
    (connections ?? []).filter(
        (c) =>
            c.role === "destination" &&
            (c.status === "connected" || c.status === "pending")
    );

// One criterion per line, blank lines dropped
export const parseCriteria = (text: string): string[] =>
    text
        .split("\n")
        .map((line) => line.replace(/^\s*[-*]\s+/, "").trim())
        .filter(Boolean);
