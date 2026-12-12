import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    createKnowledge,
    deleteKnowledge,
    fetchKnowledge,
    updateKnowledge,
    type CreateKnowledgeBody,
    type UpdateKnowledgeBody,
} from "../../api/knowledge";
import { qk } from "../../api/queryKeys";
import useOrgId from "./useOrgId";

// Every entry of every kind in one request. The page groups them itself, so
// the section counts and the list come from the same data.
export const useKnowledge = () => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.knowledge(orgId),
        queryFn: () => fetchKnowledge(orgId),
        enabled: !!orgId,
    });
};

export const useKnowledgeMutations = () => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    const invalidate = () =>
        queryClient.invalidateQueries({ queryKey: qk.knowledge(orgId) });

    const create = useMutation({
        mutationFn: (body: CreateKnowledgeBody) => createKnowledge(orgId, body),
        onSuccess: invalidate,
    });
    const update = useMutation({
        mutationFn: (vars: { id: string; body: UpdateKnowledgeBody }) =>
            updateKnowledge(orgId, vars.id, vars.body),
        onSuccess: invalidate,
    });
    const remove = useMutation({
        mutationFn: (id: string) => deleteKnowledge(orgId, id),
        onSuccess: invalidate,
    });

    return { create, update, remove };
};
