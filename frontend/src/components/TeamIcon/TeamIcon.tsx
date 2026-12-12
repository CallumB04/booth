import { cn } from "../../util/cn";
import type { Team } from "../../api/teams";
import { customAppColorToTeamIconClasses } from "../../util/teams";

type TeamIconSize = "default" | "lg";

interface TeamIconProps {
    className?: string;
    team: Team;
    size?: TeamIconSize;
}

const getSizeClasses = (size: TeamIconSize) => {
    switch (size) {
        case "default":
            return "size-8 rounded-control text-meta";
        case "lg":
            return "size-10 rounded-control text-small";
    }
};

// A team's first two letters on its own colour, the same everywhere a team appears
const TeamIcon = ({ className, team, size = "default" }: TeamIconProps) => {
    return (
        <span
            className={cn(
                "flex shrink-0 items-center justify-center border font-medium lowercase select-none",
                getSizeClasses(size),
                customAppColorToTeamIconClasses(team.color),
                className
            )}
        >
            {team.name.slice(0, 2)}
        </span>
    );
};

export default TeamIcon;
