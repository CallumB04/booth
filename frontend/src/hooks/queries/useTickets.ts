import {
    useMutation,
    useQuery,
    useQueryClient,
    type UseMutationOptions,
} from "@tanstack/react-query";
import {
    approveTicket,
    fetchTicket,
    fetchTicketByKey,
    fetchTickets,
    rejectTicket,
    sendTicket,
    updateTicket,
    type RestorableStatus,
    type Ticket,
    type TicketListFilters,
    type UpdateTicketBody,
} from "../../api/tickets";
import { toApiError, toUserMessage } from "../../api/errors";
import { qk } from "../../api/queryKeys";
import useToast from "../../components/Toast/useToast";
import useOrgId from "./useOrgId";
import { optimisticTicketPatch } from "./ticketCache";

export const useTickets = (filters: TicketListFilters = {}) => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.tickets(orgId, filters),
        queryFn: () => fetchTickets(orgId, filters),
        enabled: !!orgId,
    });
};

// One ticket with its audit trail, fetched only when asked for
export const useTicket = (ticketId: string, enabled = true) => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.ticket(orgId, ticketId),
        queryFn: () => fetchTicket(orgId, ticketId),
        enabled: !!orgId && enabled,
    });
};

// One ticket found by its key (ACM-142), for jumping to it. null key: no
// lookup. A key nobody has is an error (404), not retried.
export const useTicketByKey = (key: string | null) => {
    const orgId = useOrgId();
    return useQuery({
        queryKey: qk.ticketByKey(orgId, key ?? ""),
        queryFn: () => fetchTicketByKey(orgId, key ?? ""),
        enabled: !!orgId && !!key,
        retry: false,
        staleTime: 30_000,
    });
};

// What every ticket mutation is called with. `silent` leaves the failure toast
// to the caller, for bulk actions that report once at the end.
type TicketVars = { ticket: Ticket; silent?: boolean };
type Rollback = { rollback: () => void };

// Approve, reject, send, restore and edit. Each one changes the ticket on
// screen at once, in every list and card that shows it, puts it back with a
// toast if the server says no, and refetches either way.
export const useTicketMutations = () => {
    const orgId = useOrgId();
    const queryClient = useQueryClient();
    const { toast } = useToast();

    const options = <V extends TicketVars>(
        verb: string,
        mutationFn: (vars: V) => Promise<Ticket>,
        patchOf: (vars: V) => Partial<Ticket>
    ): UseMutationOptions<Ticket, unknown, V, Rollback> => ({
        mutationFn,
        onMutate: async (vars) => {
            await Promise.all([
                queryClient.cancelQueries({ queryKey: qk.ticketsAll(orgId) }),
                queryClient.cancelQueries({ queryKey: qk.requestAll(orgId) }),
            ]);
            return {
                rollback: optimisticTicketPatch(
                    queryClient,
                    orgId,
                    vars.ticket.id,
                    patchOf(vars)
                ),
            };
        },
        onError: (error, vars, context) => {
            context?.rollback();
            if (vars.silent) return;
            toast({
                title: `couldn't ${verb} "${vars.ticket.title}"`,
                description: `it has been put back as it was. ${toUserMessage(error)}`,
                tone: "danger",
            });
        },
        onSuccess: (ticket) => {
            // the server's copy carries approved_by, sent_at and the rest
            optimisticTicketPatch(queryClient, orgId, ticket.id, ticket);
        },
        onSettled: (_data, _error, vars) => {
            queryClient.invalidateQueries({ queryKey: qk.ticketsAll(orgId) });
            queryClient.invalidateQueries({ queryKey: qk.requestAll(orgId) });
            queryClient.invalidateQueries({ queryKey: qk.requestsAll(orgId) });
            queryClient.invalidateQueries({
                queryKey: qk.ticket(orgId, vars.ticket.id),
            });
        },
    });

    const update = useMutation(
        options(
            "save",
            (vars: TicketVars & { body: UpdateTicketBody }) =>
                updateTicket(orgId, vars.ticket.id, vars.body),
            (vars) => vars.body
        )
    );
    const approve = useMutation(
        options(
            "approve",
            (vars: TicketVars) => approveTicket(orgId, vars.ticket.id),
            () => ({ status: "approved" })
        )
    );
    const reject = useMutation(
        options(
            "reject",
            (vars: TicketVars & { reason?: string }) =>
                rejectTicket(orgId, vars.ticket.id, vars.reason),
            () => ({ status: "rejected" })
        )
    );
    const send = useMutation(
        options(
            "send",
            (vars: TicketVars) => sendTicket(orgId, vars.ticket.id),
            () => ({ status: "sent" })
        )
    );
    // Back to undecided: un-approves an approved ticket, restores a rejected
    // one. `to` names where it came from, so undo puts a ticket back in the
    // review queue rather than quietly demoting it to a draft. A server that
    // refuses that (an older API, or a status it can't return from) gets the
    // plain "draft" every version accepts.
    const restore = useMutation(
        options(
            "move back",
            async (vars: TicketVars & { to?: RestorableStatus }) => {
                const to = vars.to ?? "draft";
                try {
                    return await updateTicket(orgId, vars.ticket.id, {
                        status: to,
                    });
                } catch (error) {
                    const status = toApiError(error).status;
                    const refused = status >= 400 && status < 500;
                    if (to === "draft" || !refused) throw error;
                    return updateTicket(orgId, vars.ticket.id, {
                        status: "draft",
                    });
                }
            },
            (vars) => ({ status: vars.to ?? "draft", approved_by: null })
        )
    );

    return { update, approve, reject, send, restore };
};
