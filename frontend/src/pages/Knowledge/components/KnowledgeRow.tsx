import type { KnowledgeEntry } from "../../../api/knowledge";
import type { Team } from "../../../api/teams";
import Button from "../../../components/Button/Button";
import { PROVIDER_LABELS } from "../../../components/ProviderIcon/providerLabels";
import { TICKET_TYPE_LABELS } from "../../../constants/status";

interface KnowledgeRowProps {
    entry: KnowledgeEntry;
    teams: Team[];
    canChange: boolean; // its creator, or an owner or admin
    onEdit: () => void;
    onDelete: () => void;
}

// The kind-specific facts of an entry, as one plain line
const factsOf = (entry: KnowledgeEntry, teams: Team[]): string => {
    const { aliases, team_id, handles, type, priority, provider } =
        entry.metadata;
    const team = teams.find((t) => t.id === team_id)?.name;
    const parts: string[] = [];

    if (entry.kind === "term" && aliases?.length) {
        parts.push(`also called ${aliases.join(", ")}`);
    }
    if (entry.kind === "person") {
        if (team) parts.push(team);
        if (handles?.slack) parts.push(`${handles.slack} on slack`);
        if (handles?.github) parts.push(`${handles.github} on github`);
    }
    if (entry.kind === "rule") {
        if (type) parts.push(`${TICKET_TYPE_LABELS[type]} tickets`);
        if (team) parts.push(`routes to ${team}`);
        if (priority) parts.push(`sets ${priority} priority`);
    }
    if (entry.kind === "source" && provider) {
        parts.push(`from ${PROVIDER_LABELS[provider] ?? provider}`);
    }
    return parts.join(", ");
};

const KnowledgeRow = ({
    entry,
    teams,
    canChange,
    onEdit,
    onDelete,
}: KnowledgeRowProps) => {
    const facts = factsOf(entry, teams);
    const { url } = entry.metadata;

    return (
        <li className="border-b-hairline flex flex-col gap-x-4 gap-y-2 border-b px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 space-y-1">
                {/* stored text keeps its own capitals */}
                <p className="text-fg text-body font-medium">{entry.title}</p>
                {entry.body && (
                    <p className="text-fg-muted text-small measure line-clamp-3">
                        {entry.body}
                    </p>
                )}
                {(facts || url) && (
                    <p className="text-fg-faint text-small">
                        {facts}
                        {facts && url && ", "}
                        {url && (
                            <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-forest-text rounded-machine break-all underline-offset-3 hover:underline"
                            >
                                {url.replace(/^https?:\/\//, "")}
                            </a>
                        )}
                    </p>
                )}
            </div>

            {canChange && (
                <div className="-ml-2.5 flex shrink-0 gap-1 sm:ml-0">
                    <Button
                        variant="ghost"
                        size="xs"
                        className="max-sm:h-10 max-sm:px-3.5"
                        aria-label={`edit ${entry.title}`}
                        onClick={onEdit}
                    >
                        edit
                    </Button>
                    {/* quiet until it is meant: the confirmation carries the red */}
                    <Button
                        variant="ghost"
                        size="xs"
                        className="hover:text-danger-text hover:bg-danger-tint max-sm:h-10 max-sm:px-3.5"
                        aria-label={`delete ${entry.title}`}
                        onClick={onDelete}
                    >
                        delete
                    </Button>
                </div>
            )}
        </li>
    );
};

export default KnowledgeRow;
