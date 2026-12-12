import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createConnection,
    disconnectConnection,
    fetchConnections,
    updateConnection,
    type ConnectionConfig,
    type ConnectionProvider,
} from "../../api/connections";
import { qk } from "../../api/queryKeys";
import useOrgId from "./useOrgId";

export const useConnections = () => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.connections(orgId),
        queryFn: () => fetchConnections(orgId),
        enabled: !!orgId,
    });
};

// Connection writes are for owners and admins
export const useConnectionMutations = () => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: qk.connections(orgId) });
        // disconnecting a default destination clears it in settings
        queryClient.invalidateQueries({ queryKey: qk.settings(orgId) });
    };

    const connect = useMutation({
        mutationFn: (provider: ConnectionProvider) =>
            createConnection(orgId, { provider }),
        onSuccess: invalidate,
    });
    const configure = useMutation({
        mutationFn: (vars: { id: string; config: ConnectionConfig }) =>
            updateConnection(orgId, vars.id, { config: vars.config }),
        onSuccess: invalidate,
    });
    // retry after an error, or reconnect after disconnecting: back to pending
    const retry = useMutation({
        mutationFn: (id: string) =>
            updateConnection(orgId, id, { status: "pending" }),
        onSuccess: invalidate,
    });
    const disconnect = useMutation({
        mutationFn: (id: string) => disconnectConnection(orgId, id),
        onSuccess: invalidate,
    });

    return { connect, configure, retry, disconnect };
};
