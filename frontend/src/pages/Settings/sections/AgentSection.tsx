import { useState } from "react";
import { Link } from "react-router-dom";
import {
    ALL_AGENT_TONES,
    type AgentTone,
    type OrganisationSettings,
} from "../../../api/settings";
import { toUserMessage } from "../../../api/errors";
import ActionBar from "../../../components/ActionBar/ActionBar";
import ClickableText from "../../../components/Text/ClickableText";
import ErrorState from "../../../components/ErrorState/ErrorState";
import RadioGroup from "../../../components/RadioGroup/RadioGroup";
import SkeletonText from "../../../components/Skeleton/SkeletonText";
import Slider from "../../../components/Slider/Slider";
import Textarea from "../../../components/Textarea/Textarea";
import Toggle from "../../../components/Toggle/Toggle";
import useToast from "../../../components/Toast/useToast";
import { AI_DRAFTING_ENABLED } from "../../../constants/features";
import { useConnections } from "../../../hooks/queries/useConnections";
import {
    useMyRole,
    useOrganisationSettings,
    useUpdateSettings,
} from "../../../hooks/queries/useOrganisationAdmin";
import SectionIntro from "./SectionIntro";

const TONE_DESCRIPTIONS: Record<AgentTone, string> = {
    neutral: "plain and even. the default.",
    concise: "as few words as the ticket needs.",
    friendly: "warmer, the way a teammate would write it.",
    formal: "complete sentences, no shorthand.",
};

interface AgentFormProps {
    settings: OrganisationSettings;
    canManage: boolean;
    hasConnectedDestination: boolean;
}

const AgentForm = ({
    settings,
    canManage,
    hasConnectedDestination,
}: AgentFormProps) => {
    const { toast } = useToast();
    const update = useUpdateSettings();

    // the slider works in whole percent, the API in 0..1
    const storedPercent = Math.round(settings.approval_threshold * 100);
    const [percent, setPercent] = useState<number>(storedPercent);
    const [autoSend, setAutoSend] = useState<boolean>(settings.auto_send);
    const [tone, setTone] = useState<AgentTone>(settings.tone);
    const [template, setTemplate] = useState<string>(settings.ticket_template);

    const isDirty =
        percent !== storedPercent ||
        autoSend !== settings.auto_send ||
        tone !== settings.tone ||
        template !== settings.ticket_template;

    const discard = () => {
        setPercent(storedPercent);
        setAutoSend(settings.auto_send);
        setTone(settings.tone);
        setTemplate(settings.ticket_template);
    };

    const save = () =>
        update.mutate(
            {
                approval_threshold: percent / 100,
                auto_send: autoSend,
                tone,
                ticket_template: template,
            },
            {
                onSuccess: () =>
                    toast({ title: "agent settings saved", tone: "success" }),
                onError: (error) =>
                    toast({
                        title: "the settings weren't saved",
                        description: `your changes are still here. ${toUserMessage(error)}`,
                        tone: "danger",
                    }),
            }
        );

    // auto-send can always be turned off, but only on with somewhere to send
    const autoSendLocked = !hasConnectedDestination && !autoSend;

    return (
        <>
            <div className="space-y-8">
                <div className="space-y-2">
                    <Slider
                        label="approval threshold"
                        value={percent}
                        min={0}
                        max={100}
                        step={5}
                        disabled={!canManage}
                        formatValue={(value) => `${value}%`}
                        onChange={setPercent}
                    />
                    <p className="text-fg-muted text-small measure">
                        {percent === 0
                            ? "at 0%, no draft waits in the inbox on confidence alone."
                            : `tickets booth is less than ${percent}% sure about wait in the inbox for a person.`}
                    </p>
                </div>

                <div className="space-y-2">
                    <Toggle
                        label="send confident tickets without waiting"
                        checked={autoSend}
                        disabled={!canManage || autoSendLocked}
                        onChange={setAutoSend}
                    />
                    <p className="text-fg-muted text-small measure">
                        {autoSendLocked ? (
                            <>
                                this needs somewhere to send to.{" "}
                                <Link
                                    to="/connections"
                                    className="text-forest-text rounded-machine font-medium underline-offset-3 hover:underline"
                                >
                                    connect a destination
                                </Link>{" "}
                                first.
                            </>
                        ) : (
                            "when on, tickets at or above the threshold go to the default destination with nobody approving them. everything below it still waits."
                        )}
                    </p>
                </div>

                <RadioGroup
                    label="how booth writes"
                    boxed
                    disabled={!canManage}
                    options={ALL_AGENT_TONES.map((t) => ({
                        label: t,
                        value: t,
                        description: TONE_DESCRIPTIONS[t],
                    }))}
                    value={tone}
                    onChange={(value) => setTone(value as AgentTone)}
                />

                <div className="space-y-2">
                    <Textarea
                        label="ticket template (optional)"
                        className="text-small font-mono leading-relaxed"
                        placeholder={
                            "## problem\n\n## acceptance criteria\n\n## context"
                        }
                        rows={7}
                        value={template}
                        disabled={!canManage}
                        onChange={setTemplate}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <p className="text-fg-muted text-small">
                            the shape every ticket's description takes. left
                            empty, booth uses its own.
                        </p>
                        {canManage && template !== "" && (
                            <ClickableText onClick={() => setTemplate("")}>
                                reset to booth's own
                            </ClickableText>
                        )}
                    </div>
                </div>

                {!AI_DRAFTING_ENABLED && (
                    <p className="text-fg-faint text-small measure">
                        drafting isn't connected in this environment. these are
                        saved and take effect when it is.
                    </p>
                )}
                {!canManage && (
                    <p className="text-fg-muted text-small">
                        owners and admins can change these.
                    </p>
                )}
            </div>

            {/* Nothing is saved until asked, and the bar won't let it be forgotten */}
            {isDirty && canManage && (
                <ActionBar
                    className="rounded-card mt-8 border px-4"
                    meta="unsaved changes"
                    primary={{
                        label: "save changes",
                        onClick: save,
                        loading: update.isPending,
                    }}
                    secondary={{
                        label: "discard",
                        onClick: discard,
                        disabled: update.isPending,
                    }}
                />
            )}
        </>
    );
};

const AgentSection = () => {
    const { canManage } = useMyRole();
    const {
        data: settings,
        error,
        refetch,
        isRefetching,
    } = useOrganisationSettings();
    const { data: connections } = useConnections();

    const hasConnectedDestination = (connections ?? []).some(
        (c) => c.role === "destination" && c.status === "connected"
    );

    return (
        <div className="space-y-6">
            <SectionIntro title="agent">
                how cautious booth is, how it writes, and what a ticket looks
                like when it arrives in your tracker.
            </SectionIntro>
            {error && !settings ? (
                <ErrorState
                    title="couldn't load the agent settings"
                    error={error}
                    onRetry={refetch}
                    retrying={isRefetching}
                />
            ) : settings ? (
                // remounted after a save so the fields restart from what is stored
                <AgentForm
                    key={settings.updated_at}
                    settings={settings}
                    canManage={canManage}
                    hasConnectedDestination={hasConnectedDestination}
                />
            ) : (
                <SkeletonText lines={6} />
            )}
        </div>
    );
};

export default AgentSection;
