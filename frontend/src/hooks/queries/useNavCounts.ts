import type { NavCountKey } from "../../constants/navigation";
import { inboxTabFilter, matchesInboxTab } from "../../constants/status";
import { useTickets } from "./useTickets";

// Numbers for the badges in the rail. The inbox count is the "needs review"
// tab's own query, so approving a ticket there takes one off the badge in the
// same frame.
const useNavCounts = (): Partial<Record<NavCountKey, number>> => {
    const { data } = useTickets(inboxTabFilter("needs_review"));
    return {
        inbox: (data ?? []).filter((t) => matchesInboxTab(t, "needs_review"))
            .length,
    };
};

export default useNavCounts;
