import {
    computeSetupProgress,
    type SetupProgress,
} from "../../pages/Requests/setupChecklist";
import { useConnections } from "./useConnections";
import { useKnowledge } from "./useKnowledge";
import {
    useInvites,
    useMembers,
    useOrganisationSettings,
} from "./useOrganisationAdmin";
import { useRequests } from "./useRequests";

type SetupState = {
    progress: SetupProgress | undefined; // undefined until everything is known
    dismissed: boolean;
};

// Gathers what the setup checklist needs. Nothing is reported until every
// piece has loaded: a checklist that ticks itself off as queries land reads
// as progress that never happened.
const useSetupProgress = (enabled: boolean): SetupState => {
    const connections = useConnections();
    const members = useMembers();
    const invites = useInvites();
    const knowledge = useKnowledge();
    const requests = useRequests();
    const settings = useOrganisationSettings();

    const ready =
        enabled &&
        connections.data &&
        members.data &&
        invites.data &&
        knowledge.data &&
        requests.data &&
        settings.data;

    if (!ready) return { progress: undefined, dismissed: false };

    return {
        progress: computeSetupProgress({
            connections: connections.data,
            memberCount: members.data.length,
            inviteCount: invites.data.length,
            knowledgeCount: knowledge.data.length,
            requestCount: requests.data.length,
        }),
        dismissed: settings.data.onboarding_dismissed_at !== null,
    };
};

export default useSetupProgress;
