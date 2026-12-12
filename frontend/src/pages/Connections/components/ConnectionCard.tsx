import type { Connection } from "../../../api/connections";
import { toUserMessage } from "../../../api/errors";
import Button from "../../../components/Button/Button";
import ConfirmPopup from "../../../components/ConfirmPopup/ConfirmPopup";
import ProviderIcon from "../../../components/ProviderIcon/ProviderIcon";
import { PROVIDER_LABELS } from "../../../components/ProviderIcon/providerLabels";
import StatusTag from "../../../components/StatusTag/StatusTag";
import useToast from "../../../components/Toast/useToast";
import type { ProviderInfo } from "../../../constants/providers";
import { usePopup } from "../../../contexts/PopupContext";
import { useConnectionMutations } from "../../../hooks/queries/useConnections";
import ConnectionConfigPopup from "../../../layout/Popups/ConnectionConfigPopup";

interface ConnectionCardProps {
    info: ProviderInfo;
    connection: Connection | undefined; // undefined: never connected
    isDefault: boolean; // the organisation's default destination
    canManage: boolean;
}

// One tool. What it shows and offers follows the connection's real state.
// booth can create and configure a connection but cannot yet complete the
// provider's authorisation, and the card says so instead of showing a
// connection as live when it isn't.
const ConnectionCard = ({
    info,
    connection,
    isDefault,
    canManage,
}: ConnectionCardProps) => {
    const { toast } = useToast();
    const { pushPopup, popPopup } = usePopup();
    const { connect, retry, disconnect } = useConnectionMutations();
    const name = PROVIDER_LABELS[info.provider];
    const status = connection?.status;

    const report = (title: string) => (error: unknown) =>
        toast({ title, description: toUserMessage(error), tone: "danger" });

    const configure = () => {
        if (!connection) return;
        pushPopup(
            <ConnectionConfigPopup
                connection={connection}
                closePopup={popPopup}
            />
        );
    };

    const confirmDisconnect = () => {
        if (!connection) return;
        pushPopup(
            <ConfirmPopup
                title={`disconnect ${name}?`}
                description={
                    info.role === "destination"
                        ? "tickets already sent keep their record. nothing new can be sent there until it's reconnected. its settings are kept."
                        : "booth stops using it straight away. its settings are kept, so reconnecting picks up where it left off."
                }
                confirmLabel={`disconnect ${name}`}
                danger
                closePopup={popPopup}
                onConfirm={async () => {
                    try {
                        await disconnect.mutateAsync(connection.id);
                    } catch (error) {
                        report(`${name} wasn't disconnected`)(error);
                        throw error;
                    }
                    toast({ title: `${name} disconnected` });
                }}
            />
        );
    };

    // the settings that have been filled in, as "label value" pairs
    const configured = info.fields
        .map((f) => ({ label: f.label, value: connection?.config[f.key] }))
        .filter((f): f is { label: string; value: string } => !!f.value);

    const isLive = status === "connected" || status === "pending";

    return (
        <article className="border-hairline bg-surface rounded-card flex flex-col gap-3.5 border p-4">
            <div className="flex items-start gap-3">
                <ProviderIcon provider={info.provider} />
                <div className="min-w-0 flex-1 space-y-0.5">
                    <h3 className="text-fg text-body font-medium">
                        {name}
                        {isDefault && (
                            <span className="text-fg-faint font-normal">
                                , default destination
                            </span>
                        )}
                    </h3>
                    <p className="text-fg-muted text-small">{info.blurb}</p>
                </div>
                {status ? (
                    <StatusTag status={status} className="shrink-0" />
                ) : (
                    <StatusTag
                        status="disconnected"
                        label="not connected"
                        className="shrink-0"
                    />
                )}
            </div>

            {/* What is true about it right now */}
            {status === "pending" && (
                <p className="text-fg-muted text-small">
                    authorisation is still to come. booth has created this
                    connection but can't complete sign-in with {name} yet
                    {info.role === "destination"
                        ? ". you can configure it and choose it as a destination in the meantime."
                        : ". you can configure it in the meantime."}
                </p>
            )}
            {status === "error" && (
                <p role="alert" className="text-attention-text text-small">
                    {name} reported a problem
                    {connection?.error_message
                        ? `: ${connection.error_message}.`
                        : "."}{" "}
                    {canManage
                        ? "retry puts it back to pending."
                        : "an owner or admin can retry it."}
                </p>
            )}
            {status === "disconnected" && (
                <p className="text-fg-muted text-small">
                    disconnected. its settings are kept.
                </p>
            )}

            {isLive && configured.length > 0 && (
                <dl className="text-small flex flex-wrap gap-x-5 gap-y-1">
                    {configured.map((f) => (
                        <div key={f.label} className="flex gap-1.5">
                            <dt className="text-fg-faint">{f.label}</dt>
                            <dd className="text-fg">{f.value}</dd>
                        </div>
                    ))}
                </dl>
            )}

            {canManage && (
                <div className="mt-auto flex flex-wrap gap-2 pt-0.5">
                    {!connection && (
                        <Button
                            variant="secondary"
                            size="sm"
                            loading={connect.isPending}
                            onClick={() =>
                                connect.mutate(info.provider, {
                                    onError: report(`${name} wasn't connected`),
                                })
                            }
                        >
                            connect
                        </Button>
                    )}
                    {isLive && info.fields.length > 0 && (
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={configure}
                        >
                            configure
                        </Button>
                    )}
                    {(status === "error" || status === "disconnected") &&
                        connection && (
                            <Button
                                variant="secondary"
                                size="sm"
                                loading={retry.isPending}
                                onClick={() =>
                                    retry.mutate(connection.id, {
                                        onError: report(
                                            `${name} couldn't be retried`
                                        ),
                                    })
                                }
                            >
                                {status === "error" ? "retry" : "reconnect"}
                            </Button>
                        )}
                    {connection && status !== "disconnected" && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={confirmDisconnect}
                        >
                            disconnect
                        </Button>
                    )}
                </div>
            )}
        </article>
    );
};

export default ConnectionCard;
