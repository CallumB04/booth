import { useState, type FormEvent } from "react";
import type {
    KnowledgeEntry,
    KnowledgeKind,
    KnowledgeMetadata,
} from "../../api/knowledge";
import {
    ALL_TICKET_PRIORITIES,
    ALL_TICKET_TYPES,
    type TicketPriority,
    type TicketType,
} from "../../api/tickets";
import { toUserMessage } from "../../api/errors";
import Button from "../../components/Button/Button";
import Dropdown from "../../components/Dropdown/Dropdown";
import Input from "../../components/Input/Input";
import Popup from "../../components/Popup/Popup";
import PopupButtonsContainer from "../../components/Popup/PopupButtonsContainer";
import Textarea from "../../components/Textarea/Textarea";
import { TICKET_TYPE_LABELS } from "../../constants/status";
import { useKnowledgeMutations } from "../../hooks/queries/useKnowledge";
import useRoutingOptions, { NONE } from "../../hooks/queries/useRoutingOptions";
import { kindConfig } from "../../pages/Knowledge/knowledgeKinds";
import { fullName } from "../../util/people";

interface KnowledgeEntryPopupProps {
    kind: KnowledgeKind;
    entry?: KnowledgeEntry; // editing when given, adding otherwise
    closePopup: () => void;
}

// Drops keys that ended up empty, so metadata only carries what was set
const compact = (metadata: KnowledgeMetadata): KnowledgeMetadata =>
    Object.fromEntries(
        Object.entries(metadata).filter(([, value]) => {
            if (value === undefined || value === "") return false;
            if (Array.isArray(value)) return value.length > 0;
            if (typeof value === "object" && value !== null) {
                return Object.values(value).some(Boolean);
            }
            return true;
        })
    );

// Adds or edits one thing booth knows. The title and body are the same for
// every kind, the fields under them belong to the kind.
const KnowledgeEntryPopup = ({
    kind,
    entry,
    closePopup,
}: KnowledgeEntryPopupProps) => {
    const config = kindConfig(kind);
    const { create, update } = useKnowledgeMutations();
    const routing = useRoutingOptions();
    const initial = entry?.metadata ?? {};

    const [title, setTitle] = useState<string>(entry?.title ?? "");
    const [body, setBody] = useState<string>(entry?.body ?? "");
    // term
    const [aliases, setAliases] = useState<string>(
        (initial.aliases ?? []).join(", ")
    );
    // person, and the team a rule routes to
    const [userId, setUserId] = useState<string>(initial.user_id ?? NONE);
    const [teamId, setTeamId] = useState<string>(initial.team_id ?? NONE);
    const [slack, setSlack] = useState<string>(initial.handles?.slack ?? "");
    const [github, setGithub] = useState<string>(initial.handles?.github ?? "");
    // rule
    const [type, setType] = useState<string>(initial.type ?? NONE);
    const [priority, setPriority] = useState<string>(initial.priority ?? NONE);
    // source
    const [url, setUrl] = useState<string>(initial.url ?? "");

    const mutation = entry ? update : create;

    const buildMetadata = (): KnowledgeMetadata => {
        // keys this form doesn't know about are carried through untouched
        const next: KnowledgeMetadata = { ...initial };
        if (kind === "term") {
            next.aliases = aliases
                .split(",")
                .map((a) => a.trim())
                .filter(Boolean);
        }
        if (kind === "person") {
            next.user_id = userId;
            next.team_id = teamId;
            next.handles = { slack: slack.trim(), github: github.trim() };
        }
        if (kind === "rule") {
            next.type = (type || undefined) as TicketType | undefined;
            next.team_id = teamId;
            next.priority = (priority || undefined) as
                | TicketPriority
                | undefined;
        }
        if (kind === "source") next.url = url.trim();
        return compact(next);
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!title.trim() || mutation.isPending) return;
        const payload = {
            title: title.trim(),
            body: body.trim(),
            metadata: buildMetadata(),
        };
        if (entry) {
            update.mutate(
                { id: entry.id, body: payload },
                { onSuccess: closePopup }
            );
        } else {
            create.mutate({ kind, ...payload }, { onSuccess: closePopup });
        }
    };

    // picking a member fills in their name, unless one was already typed
    const pickMember = (id: string) => {
        setUserId(id);
        const member = routing.members.find((m) => m.user.id === id);
        if (member && !title.trim()) setTitle(fullName(member.user));
    };

    return (
        <Popup
            className="max-h-[calc(100vh-3rem)] w-130 overflow-y-auto"
            title={
                entry ? `edit ${config.singular}` : `add a ${config.singular}`
            }
            description={config.intro}
            preventClose={mutation.isPending}
            closePopup={closePopup}
        >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {kind === "person" && (
                    <Dropdown
                        label="member (optional)"
                        options={[
                            { label: "not a member of booth", value: NONE },
                            ...routing.assignees.slice(1),
                        ]}
                        value={userId}
                        onChange={pickMember}
                    />
                )}

                <Input
                    label={config.titleLabel}
                    placeholder={config.titlePlaceholder}
                    value={title}
                    autoFocus
                    onChange={setTitle}
                />
                <Textarea
                    label={config.bodyLabel}
                    placeholder={config.bodyPlaceholder}
                    rows={3}
                    value={body}
                    onChange={setBody}
                />

                {kind === "term" && (
                    <Input
                        label="also called (optional, separate with commas)"
                        placeholder="customer portal, client site"
                        value={aliases}
                        onChange={setAliases}
                    />
                )}

                {kind === "person" && (
                    <>
                        <Dropdown
                            label="team (optional)"
                            options={routing.teamOptions}
                            value={teamId}
                            onChange={setTeamId}
                        />
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Input
                                label="slack handle (optional)"
                                placeholder="@devon"
                                value={slack}
                                onChange={setSlack}
                            />
                            <Input
                                label="github username (optional)"
                                placeholder="devon-ok"
                                value={github}
                                onChange={setGithub}
                            />
                        </div>
                    </>
                )}

                {kind === "rule" && (
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Dropdown
                            label="for tickets of type"
                            options={[
                                { label: "any type", value: NONE },
                                ...ALL_TICKET_TYPES.map((t) => ({
                                    label: TICKET_TYPE_LABELS[t],
                                    value: t,
                                })),
                            ]}
                            value={type}
                            onChange={setType}
                        />
                        <Dropdown
                            label="route to"
                            options={routing.teamOptions}
                            value={teamId}
                            onChange={setTeamId}
                        />
                        <Dropdown
                            label="set priority"
                            options={[
                                { label: "leave as drafted", value: NONE },
                                ...ALL_TICKET_PRIORITIES.map((p) => ({
                                    label: p,
                                    value: p,
                                })),
                            ]}
                            value={priority}
                            onChange={setPriority}
                        />
                    </div>
                )}

                {kind === "source" && (
                    <Input
                        label="link (optional)"
                        type="url"
                        placeholder="https://"
                        value={url}
                        onChange={setUrl}
                    />
                )}

                {mutation.isError && (
                    <p role="alert" className="text-danger-text text-small">
                        this wasn't saved. {toUserMessage(mutation.error)}
                    </p>
                )}

                <PopupButtonsContainer className="sm:justify-end">
                    <Button
                        variant="secondary"
                        className="w-full sm:w-max"
                        disabled={mutation.isPending}
                        onClick={closePopup}
                    >
                        cancel
                    </Button>
                    <Button
                        variant="primary"
                        type="submit"
                        className="w-full sm:w-max"
                        disabled={!title.trim()}
                        loading={mutation.isPending}
                    >
                        {entry ? "save changes" : `add a ${config.singular}`}
                    </Button>
                </PopupButtonsContainer>
            </form>
        </Popup>
    );
};

export default KnowledgeEntryPopup;
