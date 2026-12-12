import type { ConnectionRole } from "../../api/connections";
import { toUserMessage } from "../../api/errors";
import Dropdown from "../../components/Dropdown/Dropdown";
import ErrorState from "../../components/ErrorState/ErrorState";
import Page from "../../components/Page/Page";
import Section from "../../components/Section/Section";
import Skeleton from "../../components/Skeleton/Skeleton";
import useToast from "../../components/Toast/useToast";
import { providersByRole } from "../../constants/providers";
import { useConnections } from "../../hooks/queries/useConnections";
import {
    useMyRole,
    useOrganisationSettings,
    useUpdateSettings,
} from "../../hooks/queries/useOrganisationAdmin";
import { NONE } from "../../hooks/queries/useRoutingOptions";
import usePageTitle from "../../hooks/usePageTitle";
import { destinationLabel, selectableDestinations } from "../../util/tickets";
import ConnectionCard from "./components/ConnectionCard";

const GROUPS: { role: ConnectionRole; label: string; note: string }[] = [
    {
        role: "chat",
        label: "chat",
        note: "where requests come from, besides this app.",
    },
    {
        role: "destination",
        label: "destinations",
        note: "where approved tickets are sent. booth is not a tracker, they live there.",
    },
    {
        role: "source",
        label: "sources",
        note: "what booth may read for context when it drafts.",
    },
];

// The tools booth listens to, sends to and learns from
const ConnectionsPage = () => {
    usePageTitle("connections / booth");

    const { toast } = useToast();
    const { canManage } = useMyRole();
    const {
        data: connections,
        isPending,
        error,
        refetch,
        isRefetching,
    } = useConnections();
    const { data: settings } = useOrganisationSettings();
    const updateSettings = useUpdateSettings();

    const destinations = selectableDestinations(connections);
    const defaultId = settings?.default_destination_connection_id ?? NONE;

    const setDefault = (value: string) =>
        updateSettings.mutate(
            {
                default_destination_connection_id:
                    value === NONE ? null : value,
            },
            {
                onError: (err) =>
                    toast({
                        title: "the default destination wasn't changed",
                        description: toUserMessage(err),
                        tone: "danger",
                    }),
            }
        );

    return (
        <Page title="connections">
            {!canManage && (
                <p className="border-hairline bg-surface-sunken text-fg-muted text-small rounded-card border px-4 py-3">
                    you can see what's connected. owners and admins connect and
                    configure tools.
                </p>
            )}

            {error && !connections ? (
                <ErrorState
                    title="couldn't load connections"
                    error={error}
                    onRetry={refetch}
                    retrying={isRefetching}
                />
            ) : (
                GROUPS.map((group) => (
                    <Section
                        key={group.role}
                        label={group.label}
                        className="pt-2"
                        action={
                            group.role === "destination" &&
                            settings &&
                            destinations.length > 0 && (
                                <Dropdown
                                    size="sm"
                                    inlineLabel="default"
                                    menuClassName="right-0 left-auto"
                                    disabled={
                                        !canManage || updateSettings.isPending
                                    }
                                    options={[
                                        { label: "none", value: NONE },
                                        ...destinations.map((c) => ({
                                            label: destinationLabel(c),
                                            value: c.id,
                                        })),
                                    ]}
                                    value={defaultId}
                                    onChange={setDefault}
                                />
                            )
                        }
                    >
                        <p className="text-fg-muted text-small -mt-1">
                            {group.note}
                            {group.role === "destination" &&
                                " new tickets go to the default unless someone picks another."}
                        </p>
                        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                            {providersByRole(group.role).map((info) =>
                                isPending ? (
                                    <Skeleton
                                        key={info.provider}
                                        className="rounded-card h-36"
                                    />
                                ) : (
                                    <ConnectionCard
                                        key={info.provider}
                                        info={info}
                                        connection={connections?.find(
                                            (c) => c.provider === info.provider
                                        )}
                                        isDefault={
                                            defaultId !== NONE &&
                                            connections?.find(
                                                (c) => c.id === defaultId
                                            )?.provider === info.provider
                                        }
                                        canManage={canManage}
                                    />
                                )
                            )}
                        </div>
                    </Section>
                ))
            )}
        </Page>
    );
};

export default ConnectionsPage;
