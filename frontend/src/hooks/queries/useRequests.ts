import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import {
    createRequest,
    createTicket,
    fetchRequest,
    fetchRequests,
    postRequestMessage,
    requestDraft,
    updateRequest,
    type CreateRequestBody,
    type RequestDetail,
    type RequestListFilters,
    type RequestMessage,
    type UpdateRequestBody,
} from "../../api/requests";
import type { CreateTicketBody } from "../../api/tickets";
import { qk } from "../../api/queryKeys";
import { deriveRequestStatus } from "../../constants/status";
import useOrgId from "./useOrgId";

export const useRequests = (filters: RequestListFilters = {}) => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.requests(orgId, filters),
        queryFn: () => fetchRequests(orgId, filters),
        enabled: !!orgId,
        // a changed search keeps the last list on screen until the new one
        // lands, so typing never flashes a skeleton. Never across
        // organisations: another organisation's requests are not a stand-in.
        placeholderData: (previous, previousQuery) =>
            previousQuery?.queryKey[1] === orgId
                ? keepPreviousData(previous)
                : undefined,
    });
};

// One request with its thread and tickets. With pollWhileDrafting it asks
// again every five seconds for as long as it is drafting with nothing drafted.
export const useRequest = (
    requestId: string | undefined,
    { pollWhileDrafting = false }: { pollWhileDrafting?: boolean } = {}
) => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.request(orgId, requestId ?? ""),
        queryFn: () => fetchRequest(orgId, requestId ?? ""),
        enabled: !!orgId && !!requestId,
        refetchInterval: (query) => {
            const data = query.state.data;
            const waiting =
                data?.status === "drafting" && data.tickets.length === 0;
            return pollWhileDrafting && waiting ? 5000 : false;
        },
    });
};

export const useCreateRequest = () => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: CreateRequestBody) => createRequest(orgId, body),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: qk.requestsAll(orgId) }),
    });
};

export const useUpdateRequest = (requestId: string) => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: UpdateRequestBody) =>
            updateRequest(orgId, requestId, body),
        onSuccess: (request) => {
            queryClient.setQueryData<RequestDetail>(
                qk.request(orgId, requestId),
                (old) => (old ? { ...old, ...request } : old)
            );
            queryClient.invalidateQueries({ queryKey: qk.requestsAll(orgId) });
        },
    });
};

// Posts a message to the thread. It appears at once and is taken back out if
// the server refuses it.
export const usePostMessage = (requestId: string) => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    const key = qk.request(orgId, requestId);

    return useMutation({
        mutationFn: (content: string) =>
            postRequestMessage(orgId, requestId, content),
        onMutate: async (content) => {
            await queryClient.cancelQueries({ queryKey: key });
            const previous = queryClient.getQueryData<RequestDetail>(key);
            const optimistic: RequestMessage = {
                id: `pending-${crypto.randomUUID()}`,
                request_id: requestId,
                role: "user",
                content,
                created_at: new Date().toISOString(),
            };
            queryClient.setQueryData<RequestDetail>(key, (old) =>
                old ? { ...old, messages: [...old.messages, optimistic] } : old
            );
            return { previous };
        },
        onError: (_error, _content, context) => {
            if (context?.previous) {
                queryClient.setQueryData(key, context.previous);
            }
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    });
};

export const useRequestDraft = (requestId: string) => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => requestDraft(orgId, requestId),
        onSuccess: () =>
            queryClient.invalidateQueries({
                queryKey: qk.request(orgId, requestId),
            }),
    });
};

// Adds a ticket written by hand
export const useCreateTicket = (requestId: string) => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: CreateTicketBody) =>
            createTicket(orgId, requestId, body),
        onSuccess: (ticket) => {
            queryClient.setQueryData<RequestDetail>(
                qk.request(orgId, requestId),
                (old) => {
                    if (!old) return old;
                    const tickets = [...old.tickets, ticket];
                    return {
                        ...old,
                        tickets,
                        ticket_count: old.ticket_count + 1,
                        // a request with a draft on it is waiting for review
                        status: deriveRequestStatus(tickets, old.status),
                    };
                }
            );
            // the server recomputes the request's status from its tickets
            queryClient.invalidateQueries({
                queryKey: qk.request(orgId, requestId),
            });
            queryClient.invalidateQueries({ queryKey: qk.ticketsAll(orgId) });
            queryClient.invalidateQueries({ queryKey: qk.requestsAll(orgId) });
        },
    });
};
