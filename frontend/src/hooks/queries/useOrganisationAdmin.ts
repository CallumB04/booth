import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    fetchOrganisationMembers,
    removeOrganisationMember,
    updateOrganisation,
    updateOrganisationMemberRole,
    type OrganisationRole,
} from "../../api/organisations";
import {
    createInvite,
    fetchInvites,
    revokeInvite,
    type InviteRole,
} from "../../api/invites";
import {
    fetchOrganisationSettings,
    updateOrganisationSettings,
    type OrganisationSettings,
    type UpdateSettingsBody,
} from "../../api/settings";
import { qk } from "../../api/queryKeys";
import { useOrganisation } from "../../contexts/OrganisationContext";
import { useUser } from "../../contexts/UserContext";
import useOrgId from "./useOrgId";

// The signed in user's role in the active organisation. The backend lets
// owners and admins review tickets and change settings, teams, connections
// and invites, and lets only owners change roles. The interface follows the
// same lines, so nobody is shown a button that would be refused.
export const useMyRole = () => {
    const role: OrganisationRole | undefined =
        useOrganisation().activeOrganisation?.role;
    return {
        role,
        isOwner: role === "owner",
        canManage: role === "owner" || role === "admin",
    };
};

export const useMembers = () => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.members(orgId),
        queryFn: () => fetchOrganisationMembers(orgId),
        enabled: !!orgId,
    });
};

export const useMemberMutations = () => {
    const orgId = useOrgId();
    const { user } = useUser();
    const queryClient = useQueryClient();
    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: qk.members(orgId) });
        queryClient.invalidateQueries({ queryKey: qk.teams(orgId) });
        queryClient.invalidateQueries({ queryKey: qk.organisations(user?.id) });
    };

    const changeRole = useMutation({
        mutationFn: (vars: { userId: string; role: OrganisationRole }) =>
            updateOrganisationMemberRole(orgId, vars.userId, vars.role),
        onSuccess: invalidate,
    });
    const remove = useMutation({
        mutationFn: (userId: string) => removeOrganisationMember(orgId, userId),
        onSuccess: invalidate,
    });

    return { changeRole, remove };
};

export const useUpdateOrganisation = () => {
    const orgId = useOrgId();
    const { user } = useUser();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: {
            name?: string;
            logo_url?: string;
            ticket_prefix?: string;
        }) => updateOrganisation(orgId, body),
        onSuccess: (_, body) => {
            queryClient.invalidateQueries({
                queryKey: qk.organisations(user?.id),
            });
            // every key is shown with the prefix, so anything holding a ticket
            // is out of date when it changes
            if (body.ticket_prefix !== undefined) {
                queryClient.invalidateQueries({
                    queryKey: qk.ticketsAll(orgId),
                });
                queryClient.invalidateQueries({ queryKey: ["ticket", orgId] });
                queryClient.invalidateQueries({
                    queryKey: qk.requestAll(orgId),
                });
            }
        },
    });
};

// Invites can only be listed by owners and admins, so this stays off for
// everyone else rather than fetching a 403.
export const useInvites = () => {
    const orgId = useOrgId();
    const { canManage } = useMyRole();
    return useQuery({
        queryKey: qk.invites(orgId),
        queryFn: () => fetchInvites(orgId),
        enabled: !!orgId && canManage,
    });
};

export const useInviteMutations = () => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    const invalidate = () =>
        queryClient.invalidateQueries({ queryKey: qk.invites(orgId) });

    const create = useMutation({
        mutationFn: (body: { email: string; role: InviteRole }) =>
            createInvite(orgId, body),
        onSuccess: invalidate,
    });
    const revoke = useMutation({
        mutationFn: (inviteId: string) => revokeInvite(orgId, inviteId),
        onSuccess: invalidate,
    });

    return { create, revoke };
};

export const useOrganisationSettings = () => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.settings(orgId),
        queryFn: () => fetchOrganisationSettings(orgId),
        enabled: !!orgId,
    });
};

export const useUpdateSettings = () => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: UpdateSettingsBody) =>
            updateOrganisationSettings(orgId, body),
        onSuccess: (settings) =>
            queryClient.setQueryData<OrganisationSettings>(
                qk.settings(orgId),
                settings
            ),
    });
};
