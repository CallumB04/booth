import type { QueryClient } from "@tanstack/react-query";
import type { RequestDetail } from "../../api/requests";
import type { Ticket } from "../../api/tickets";
import { qk } from "../../api/queryKeys";
import { deriveRequestStatus } from "../../constants/status";

// A ticket is held in several caches at once: every filtered ticket list and
// the detail of the request it belongs to. This changes it in all of them
// together, so tabs, counts and cards never disagree, and returns a function
// that puts everything back exactly as it was.
export const optimisticTicketPatch = (
    queryClient: QueryClient,
    orgId: string,
    ticketId: string,
    patch: Partial<Ticket>
): (() => void) => {
    const lists = queryClient.getQueriesData<Ticket[]>({
        queryKey: qk.ticketsAll(orgId),
    });
    const details = queryClient.getQueriesData<RequestDetail>({
        queryKey: qk.requestAll(orgId),
    });

    const apply = (ticket: Ticket): Ticket =>
        ticket.id === ticketId ? { ...ticket, ...patch } : ticket;

    queryClient.setQueriesData<Ticket[]>(
        { queryKey: qk.ticketsAll(orgId) },
        (old) => (Array.isArray(old) ? old.map(apply) : old)
    );
    queryClient.setQueriesData<RequestDetail>(
        { queryKey: qk.requestAll(orgId) },
        (old) => {
            if (!old || !Array.isArray(old.tickets)) return old;
            if (!old.tickets.some((t) => t.id === ticketId)) return old;
            const tickets = old.tickets.map(apply);
            // the request's own status follows its tickets, as on the server
            return {
                ...old,
                tickets,
                status: deriveRequestStatus(tickets, old.status),
            };
        }
    );

    return () => {
        for (const [key, data] of lists) queryClient.setQueryData(key, data);
        for (const [key, data] of details) queryClient.setQueryData(key, data);
    };
};
