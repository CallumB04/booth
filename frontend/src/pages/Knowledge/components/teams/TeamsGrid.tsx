import type { Team } from "../../../../api/teams";
import Panel from "../../../../components/Panel/Panel";
import TeamsGridTeam from "./TeamsGridTeam";

interface TeamsGridProps {
    className?: string;
    teams: Team[];
    canManage: boolean;
}

// Every team in one list, drawn the same way as the people beneath it: they
// answer the same question, so they read as one table rather than a wall of
// cards.
const TeamsGrid = ({ className, teams, canManage }: TeamsGridProps) => {
    return (
        <Panel className={className}>
            <ul aria-label="teams">
                {teams.map((t) => (
                    <TeamsGridTeam team={t} canManage={canManage} key={t.id} />
                ))}
            </ul>
        </Panel>
    );
};

export default TeamsGrid;
