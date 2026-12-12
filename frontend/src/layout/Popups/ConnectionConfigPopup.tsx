import { useState, type FormEvent } from "react";
import type { Connection, ConnectionConfig } from "../../api/connections";
import { toUserMessage } from "../../api/errors";
import Button from "../../components/Button/Button";
import Input from "../../components/Input/Input";
import Popup from "../../components/Popup/Popup";
import PopupButtonsContainer from "../../components/Popup/PopupButtonsContainer";
import ProviderIcon from "../../components/ProviderIcon/ProviderIcon";
import { PROVIDER_LABELS } from "../../components/ProviderIcon/providerLabels";
import { providerInfo } from "../../constants/providers";
import { useConnectionMutations } from "../../hooks/queries/useConnections";

interface ConnectionConfigPopupProps {
    connection: Connection;
    closePopup: () => void;
}

// The settings of one connection: which project, which channel. Each field
// says what booth will do with it.
const ConnectionConfigPopup = ({
    connection,
    closePopup,
}: ConnectionConfigPopupProps) => {
    const info = providerInfo(connection.provider);
    const { configure } = useConnectionMutations();

    const [values, setValues] = useState<Record<string, string>>(() =>
        Object.fromEntries(
            info.fields.map((f) => [f.key, connection.config[f.key] ?? ""])
        )
    );

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (configure.isPending) return;

        // the API replaces the whole config, so anything this form doesn't
        // show is sent back as it was, and emptied fields are left out
        const config: Record<string, string | undefined> = {
            ...connection.config,
        };
        for (const field of info.fields) {
            const value = values[field.key].trim();
            if (value) config[field.key] = value;
            else delete config[field.key];
        }

        configure.mutate(
            { id: connection.id, config: config as ConnectionConfig },
            { onSuccess: closePopup }
        );
    };

    return (
        <Popup
            className="w-110"
            title={`configure ${PROVIDER_LABELS[connection.provider]}`}
            description={info.blurb}
            headerIcon={{
                icon: (
                    <ProviderIcon
                        provider={connection.provider}
                        bare
                        size={18}
                    />
                ),
            }}
            preventClose={configure.isPending}
            closePopup={closePopup}
        >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {info.fields.map((field, index) => (
                    <div key={field.key} className="space-y-1.5">
                        <Input
                            label={field.label}
                            placeholder={field.placeholder}
                            value={values[field.key]}
                            autoFocus={index === 0}
                            onChange={(value) =>
                                setValues((prev) => ({
                                    ...prev,
                                    [field.key]: value,
                                }))
                            }
                        />
                        <p className="text-fg-faint text-meta">{field.help}</p>
                    </div>
                ))}

                {connection.status !== "connected" && (
                    <p className="text-fg-muted text-small">
                        these are saved now and used once authorisation with{" "}
                        {PROVIDER_LABELS[connection.provider]} is in place.
                    </p>
                )}

                {configure.isError && (
                    <p role="alert" className="text-danger-text text-small">
                        the settings weren't saved.{" "}
                        {toUserMessage(configure.error)}
                    </p>
                )}

                <PopupButtonsContainer className="sm:justify-end">
                    <Button
                        variant="secondary"
                        className="w-full sm:w-max"
                        disabled={configure.isPending}
                        onClick={closePopup}
                    >
                        cancel
                    </Button>
                    <Button
                        variant="primary"
                        type="submit"
                        className="w-full sm:w-max"
                        loading={configure.isPending}
                    >
                        save settings
                    </Button>
                </PopupButtonsContainer>
            </form>
        </Popup>
    );
};

export default ConnectionConfigPopup;
