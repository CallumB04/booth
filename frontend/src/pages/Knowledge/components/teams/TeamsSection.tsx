import { PlusIcon } from "lucide-react";
import Button from "../../../../components/Button/Button";
import ErrorState from "../../../../components/ErrorState/ErrorState";
import Section from "../../../../components/Section/Section";
import Panel from "../../../../components/Panel/Panel";
import SkeletonRow from "../../../../components/Skeleton/SkeletonRow";
import { usePopup } from "../../../../contexts/PopupContext";
import { useTeams } from "../../../../hooks/queries/useTeams";
import TeamPopup from "../../../../layout/Popups/TeamPopup";
import TeamsGrid from "./TeamsGrid";

interface TeamsSectionProps {
    canManage: boolean;
}

// Teams sit with people because both answer the same question: who should
// this ticket go to. A team is the answer when it isn't one person.
const TeamsSection = ({ canManage }: TeamsSectionProps) => {
    const { pushPopup, popPopup } = usePopup();
    const { data: teams, isPending, error, refetch, isRefetching } = useTeams();

    return (
        <Section
            label="teams"
            action={
                canManage && (
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                            pushPopup(
                                <TeamPopup canManage closePopup={popPopup} />
                            )
                        }
                    >
                        <PlusIcon size={14} className="-ml-0.5" />
                        new team
                    </Button>
                )
            }
        >
            {error && !teams ? (
                <ErrorState
                    title="couldn't load teams"
                    error={error}
                    onRetry={refetch}
                    retrying={isRefetching}
                />
            ) : isPending ? (
                <Panel>
                    <div role="status" aria-label="loading teams">
                        <SkeletonRow avatar />
                        <SkeletonRow avatar />
                    </div>
                </Panel>
            ) : teams.length === 0 ? (
                <p className="border-hairline-strong text-fg-muted text-small rounded-card border border-dashed p-5">
                    no teams yet. a team gives booth somewhere to route a ticket
                    when it belongs to a group rather than one person
                    {canManage
                        ? "."
                        : ". an owner or admin can create the first one."}
                </p>
            ) : (
                <TeamsGrid teams={teams} canManage={canManage} />
            )}
        </Section>
    );
};

export default TeamsSection;
