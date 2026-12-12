import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    addTeamMember,
    createTeam,
    deleteTeam,
    fetchTeamMembers,
    fetchTeams,
    removeTeamMember,
    updateTeam,
    type TeamBody,
} from "../../api/teams";
import { qk } from "../../api/queryKeys";
import useOrgId from "./useOrgId";

export const useTeams = () => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.teams(orgId),
        queryFn: () => fetchTeams(orgId),
        enabled: !!orgId,
    });
};

export const useTeamMembers = (teamId: string | undefined) => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.teamMembers(orgId, teamId ?? ""),
        queryFn: () => fetchTeamMembers(orgId, teamId ?? ""),
        enabled: !!orgId && !!teamId,
    });
};

// Team writes are for owners and admins
export const useTeamMutations = () => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    // covers the team list and every team's member list
    const invalidate = () =>
        queryClient.invalidateQueries({ queryKey: qk.teams(orgId) });

    const create = useMutation({
        mutationFn: (body: TeamBody) => createTeam(orgId, body),
        onSuccess: invalidate,
    });
    const update = useMutation({
        mutationFn: (vars: { id: string; body: Partial<TeamBody> }) =>
            updateTeam(orgId, vars.id, vars.body),
        onSuccess: invalidate,
    });
    const remove = useMutation({
        mutationFn: (id: string) => deleteTeam(orgId, id),
        onSuccess: invalidate,
    });
    const addMember = useMutation({
        mutationFn: (vars: { teamId: string; userId: string }) =>
            addTeamMember(orgId, vars.teamId, vars.userId),
        onSuccess: invalidate,
    });
    const removeMember = useMutation({
        mutationFn: (vars: { teamId: string; userId: string }) =>
            removeTeamMember(orgId, vars.teamId, vars.userId),
        onSuccess: invalidate,
    });

    return { create, update, remove, addMember, removeMember };
};
