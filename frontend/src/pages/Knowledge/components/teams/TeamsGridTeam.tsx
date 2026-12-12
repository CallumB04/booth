import type { Team } from "../../../../api/teams";
import Button from "../../../../components/Button/Button";
import { usePopup } from "../../../../contexts/PopupContext";
import TeamPopup from "../../../../layout/Popups/TeamPopup";
import TeamIcon from "../../../../components/TeamIcon/TeamIcon";

interface TeamsGridTeamProps {
    team: Team;
    canManage: boolean;
}

// One team, as a row in the list. The name opens it; owners and admins also get straight to its
// members. Editing and deleting live inside the popup, beside what they change.
const TeamsGridTeam = ({ team, canManage }: TeamsGridTeamProps) => {
    const { pushPopup, popPopup } = usePopup();

    const open = (initialTab: "details" | "members") =>
        pushPopup(
            <TeamPopup
                team={team}
                canManage={canManage}
                initialTab={initialTab}
                closePopup={popPopup}
            />
        );

    return (
        <li className="border-b-hairline flex flex-col gap-x-4 gap-y-2 border-b px-4 py-3 last:border-b-0 sm:flex-row sm:items-center">
            <button
                type="button"
                className="rounded-control flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                onClick={() => open("details")}
            >
                {/* Team Logo (first 2 characters) */}
                <TeamIcon team={team} />

                {/* Name, and what the team looks after */}
                <span className="min-w-0 flex-1">
                    <span className="text-fg text-body block truncate font-medium">
                        {team.name}
                    </span>
                    {team.description && (
                        <span
                            className="text-fg-muted text-small line-clamp-2 sm:line-clamp-1"
                            title={team.description}
                        >
                            {team.description}
                        </span>
                    )}
                </span>
            </button>

            <div className="flex shrink-0 items-center gap-1 max-sm:-ml-2.5">
                <span className="text-fg-muted text-small order-last shrink-0 tabular-nums max-sm:ml-auto sm:order-none sm:mr-2 sm:w-22 sm:text-right">
                    {team.member_count}{" "}
                    {team.member_count === 1 ? "member" : "members"}
                </span>
                <Button
                    variant="ghost"
                    size="xs"
                    className="max-sm:h-10 max-sm:px-3.5"
                    onClick={() => open("members")}
                >
                    {canManage ? "manage members" : "see members"}
                </Button>
                {canManage && (
                    <Button
                        variant="ghost"
                        size="xs"
                        className="max-sm:h-10 max-sm:px-3.5"
                        onClick={() => open("details")}
                    >
                        edit
                    </Button>
                )}
            </div>
        </li>
    );
};

export default TeamsGridTeam;
