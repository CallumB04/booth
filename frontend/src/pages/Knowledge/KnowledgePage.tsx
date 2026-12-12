import { useEffect } from "react";
import {
    Navigate,
    useNavigate,
    useParams,
    useSearchParams,
} from "react-router-dom";
import { LibraryBigIcon, PlusIcon } from "lucide-react";
import type { KnowledgeEntry } from "../../api/knowledge";
import { toUserMessage } from "../../api/errors";
import Button from "../../components/Button/Button";
import ConfirmPopup from "../../components/ConfirmPopup/ConfirmPopup";
import EmptyStateCard from "../../components/EmptyStateCard/EmptyStateCard";
import ErrorState from "../../components/ErrorState/ErrorState";
import Page from "../../components/Page/Page";
import Panel from "../../components/Panel/Panel";
import Section from "../../components/Section/Section";
import SideNav from "../../components/SideNav/SideNav";
import SkeletonRow from "../../components/Skeleton/SkeletonRow";
import useToast from "../../components/Toast/useToast";
import { usePopup } from "../../contexts/PopupContext";
import { useUser } from "../../contexts/UserContext";
import {
    useKnowledge,
    useKnowledgeMutations,
} from "../../hooks/queries/useKnowledge";
import { useMyRole } from "../../hooks/queries/useOrganisationAdmin";
import { useTeams } from "../../hooks/queries/useTeams";
import usePageTitle from "../../hooks/usePageTitle";
import KnowledgeEntryPopup from "../../layout/Popups/KnowledgeEntryPopup";
import KnowledgeRow from "./components/KnowledgeRow";
import TeamsSection from "./components/teams/TeamsSection";
import { KNOWLEDGE_KINDS, kindBySlug } from "./knowledgeKinds";

// What booth has been taught, in four sections. Anyone in the organisation
// can add to it; an entry can be changed by whoever wrote it, or by an owner
// or admin.
const KnowledgePage = () => {
    usePageTitle("knowledge / booth");

    const navigate = useNavigate();
    const { kind: slug } = useParams();
    const [params, setParams] = useSearchParams();
    const { toast } = useToast();
    const { pushPopup, popPopup } = usePopup();
    const { user } = useUser();
    const { canManage } = useMyRole();

    const { data, isPending, error, refetch, isRefetching } = useKnowledge();
    const { data: teams } = useTeams();
    const { remove } = useKnowledgeMutations();

    const active = kindBySlug(slug);
    const activeKind = active?.kind;

    const openEditor = (entry?: KnowledgeEntry) => {
        if (!activeKind) return;
        pushPopup(
            <KnowledgeEntryPopup
                kind={activeKind}
                entry={entry}
                closePopup={popPopup}
            />
        );
    };

    // "teach booth something" in the command palette lands here with ?new=1
    const wantsNew = params.get("new") === "1";
    useEffect(() => {
        if (!wantsNew || !activeKind) return;
        setParams({}, { replace: true });
        pushPopup(
            <KnowledgeEntryPopup kind={activeKind} closePopup={popPopup} />
        );
        // runs once per arrival, the popup functions change every render
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wantsNew, activeKind]);

    if (!active) return <Navigate to="/knowledge/terms" replace />;

    const entries = (data ?? []).filter((e) => e.kind === active.kind);

    const confirmDelete = (entry: KnowledgeEntry) =>
        pushPopup(
            <ConfirmPopup
                title={`delete "${entry.title}"?`}
                description="booth stops using it for new drafts straight away. tickets already drafted keep what they say. this can't be undone."
                confirmLabel={`delete ${active.singular}`}
                danger
                closePopup={popPopup}
                onConfirm={async () => {
                    try {
                        await remove.mutateAsync(entry.id);
                    } catch (err) {
                        toast({
                            title: "it wasn't deleted",
                            description: toUserMessage(err),
                            tone: "danger",
                        });
                        throw err;
                    }
                    toast({ title: `deleted "${entry.title}"` });
                }}
            />
        );

    return (
        <Page
            title="knowledge"
            titleAction={
                <Button variant="primary" onClick={() => openEditor()}>
                    <PlusIcon size={15} className="-ml-1" />
                    add a {active.singular}
                </Button>
            }
        >
            <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[180px_1fr]">
                <SideNav
                    aria-label="knowledge sections"
                    options={KNOWLEDGE_KINDS.map((k) => ({
                        label: k.label,
                        count: data
                            ? data.filter((e) => e.kind === k.kind).length
                            : undefined,
                        onClick: () => navigate(`/knowledge/${k.slug}`),
                    }))}
                    activeLabel={active.label}
                />

                <div className="min-w-0 space-y-6">
                    {/* How booth uses this kind of knowledge */}
                    <div className="space-y-1">
                        <p className="text-fg text-body measure">
                            {active.intro}
                        </p>
                        <p className="text-fg-muted text-small measure">
                            for example: {active.example}
                        </p>
                    </div>

                    {active.kind === "person" && (
                        <TeamsSection canManage={canManage} />
                    )}

                    <Section
                        label={
                            active.kind === "person" ? "people" : active.label
                        }
                    >
                        {error && !data ? (
                            <ErrorState
                                title="couldn't load knowledge"
                                error={error}
                                onRetry={refetch}
                                retrying={isRefetching}
                            />
                        ) : isPending ? (
                            <Panel>
                                <div role="status" aria-label="loading">
                                    {Array.from({ length: 4 }, (_, index) => (
                                        <SkeletonRow key={index} />
                                    ))}
                                </div>
                            </Panel>
                        ) : entries.length === 0 ? (
                            <EmptyStateCard
                                icon={
                                    <LibraryBigIcon
                                        size={20}
                                        strokeWidth={1.75}
                                    />
                                }
                                title={`no ${active.label} yet`}
                                description={`booth works without them, it just has to guess more. start with one, such as: ${active.example}`}
                            />
                        ) : (
                            <Panel>
                                <ul>
                                    {entries.map((entry) => (
                                        <KnowledgeRow
                                            key={entry.id}
                                            entry={entry}
                                            teams={teams ?? []}
                                            canChange={
                                                canManage ||
                                                entry.created_by === user?.id
                                            }
                                            onEdit={() => openEditor(entry)}
                                            onDelete={() =>
                                                confirmDelete(entry)
                                            }
                                        />
                                    ))}
                                </ul>
                            </Panel>
                        )}
                    </Section>
                </div>
            </div>
        </Page>
    );
};

export default KnowledgePage;
