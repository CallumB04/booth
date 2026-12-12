import type { DropdownOption } from "../../components/Dropdown/Dropdown";
import { fullName } from "../../util/people";
import { destinationLabel, selectableDestinations } from "../../util/tickets";
import { useConnections } from "./useConnections";
import { useMembers } from "./useOrganisationAdmin";
import { useTeams } from "./useTeams";

// The value a dropdown uses for "nobody" / "no team" / "nowhere". The API
// takes null for these.
export const NONE = "";

export const toNullable = (value: string): string | null =>
    value === NONE ? null : value;

// Options for the three routing pickers on a ticket: who owns it, which team,
// and which tool it will be sent to.
const useRoutingOptions = () => {
    const { data: members } = useMembers();
    const { data: teams } = useTeams();
    const { data: connections } = useConnections();

    const assignees: DropdownOption[] = [
        { label: "nobody yet", value: NONE },
        ...(members ?? []).map((m) => ({
            // someone who has joined but not filled in a name yet is still
            // a particular person: show the address they joined with
            label: fullName(m.user) || m.email || "unnamed member",
            value: m.user.id,
        })),
    ];
    const teamOptions: DropdownOption[] = [
        { label: "no team", value: NONE },
        ...(teams ?? []).map((t) => ({ label: t.name, value: t.id })),
    ];
    const destinations: DropdownOption[] = [
        { label: "nowhere yet", value: NONE },
        ...selectableDestinations(connections).map((c) => ({
            label: destinationLabel(c),
            value: c.id,
            description:
                c.status === "pending" ? "authorisation pending" : undefined,
        })),
    ];

    return {
        members: members ?? [],
        teams: teams ?? [],
        connections: connections ?? [],
        assignees,
        teamOptions,
        destinations,
    };
};

export default useRoutingOptions;
