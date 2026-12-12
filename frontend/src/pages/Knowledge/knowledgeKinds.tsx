import type { KnowledgeKind } from "../../api/knowledge";

// Everything the knowledge page needs to know about each kind of entry: where
// it lives in the address, what it is called, how booth uses it, and how the
// form that makes one is worded.
export type KnowledgeKindConfig = {
    kind: KnowledgeKind;
    slug: string; // /knowledge/<slug>
    label: string; // the section's name in its tab and the breadcrumb, the same as its slug
    singular: string; // "add a term"
    intro: string; // how booth uses entries of this kind
    example: string;
    titleLabel: string;
    titlePlaceholder: string;
    bodyLabel: string;
    bodyPlaceholder: string;
};

export const KNOWLEDGE_KINDS: KnowledgeKindConfig[] = [
    {
        kind: "term",
        slug: "terms",
        label: "terms",
        singular: "term",
        intro: "the words your team uses that an outsider wouldn't know. when a request says one of them, booth writes the ticket with the meaning rather than the shorthand.",
        example:
            '"the portal" means the customer-facing web app, not the internal dashboard.',
        titleLabel: "term",
        titlePlaceholder: "the portal",
        bodyLabel: "what it means",
        bodyPlaceholder:
            "the customer-facing web app. not the operator dashboard, which is internal.",
    },
    {
        kind: "person",
        slug: "people",
        label: "people",
        singular: "person",
        intro: "who handles what. booth uses these to suggest an owner for each ticket, and teams to group people a ticket can be routed to.",
        example:
            "devon owns billing and exports, and is first choice for anything involving payments.",
        titleLabel: "name",
        titlePlaceholder: "devon okafor",
        bodyLabel: "what they handle",
        bodyPlaceholder: "owns billing, invoicing and the exports pipeline.",
    },
    {
        kind: "rule",
        slug: "rules",
        label: "rules",
        singular: "rule",
        intro: "things that are always true for your team. booth applies a rule when a request matches it, whatever the wording, and says so in its reasoning.",
        example: "anything touching billing goes to the backend team.",
        titleLabel: "rule, in one line",
        titlePlaceholder: "safety reports are always high priority",
        bodyLabel: "when it applies",
        bodyPlaceholder:
            "if a request mentions a robot behaving unsafely around people, however it is phrased.",
    },
    {
        kind: "source",
        slug: "sources",
        label: "sources",
        singular: "source",
        intro: "documents worth knowing about: handbooks, call notes, specs. booth records where they are. it can only read one once a matching source is connected.",
        example:
            "the engineering handbook: how tickets are written and what done means.",
        titleLabel: "name",
        titlePlaceholder: "engineering handbook",
        bodyLabel: "what's in it",
        bodyPlaceholder:
            "how the team writes tickets, names branches and defines done.",
    },
];

export const kindBySlug = (
    slug: string | undefined
): KnowledgeKindConfig | undefined =>
    KNOWLEDGE_KINDS.find((k) => k.slug === slug);

export const kindConfig = (kind: KnowledgeKind): KnowledgeKindConfig =>
    KNOWLEDGE_KINDS.find((k) => k.kind === kind) ?? KNOWLEDGE_KINDS[0];
