import { useState, type FormEvent } from "react";
import type { Organisation } from "../../../api/organisations";
import { toUserMessage } from "../../../api/errors";
import Button from "../../../components/Button/Button";
import Input from "../../../components/Input/Input";
import useToast from "../../../components/Toast/useToast";
import { useOrganisation } from "../../../contexts/OrganisationContext";
import {
    useMyRole,
    useUpdateOrganisation,
} from "../../../hooks/queries/useOrganisationAdmin";
import { formatDate } from "../../../util/date";
import { cleanTicketPrefix, ticketPrefixProblem } from "../../../util/tickets";
import SectionIntro from "./SectionIntro";

interface OrganisationFormProps {
    organisation: Organisation;
    canManage: boolean;
}

const OrganisationForm = ({
    organisation,
    canManage,
}: OrganisationFormProps) => {
    const { toast } = useToast();
    const update = useUpdateOrganisation();

    const [name, setName] = useState<string>(organisation.name);
    const [logoUrl, setLogoUrl] = useState<string>(organisation.logo_url);
    const [prefix, setPrefix] = useState<string>(organisation.ticket_prefix);

    const prefixChanged = prefix !== organisation.ticket_prefix;
    const prefixProblem = ticketPrefixProblem(prefix);
    const isDirty =
        name.trim() !== organisation.name ||
        logoUrl.trim() !== organisation.logo_url ||
        prefixChanged;
    const canSave = isDirty && !!name.trim() && !prefixProblem;

    // the key the next ticket will get, and one already issued, as they read
    // with what is typed
    const shownPrefix = prefixProblem ? organisation.ticket_prefix : prefix;
    const nextKey = `${shownPrefix}-${organisation.next_ticket_number}`;
    const lastNumber = organisation.next_ticket_number - 1;

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!canSave || update.isPending) return;
        update.mutate(
            {
                name: name.trim(),
                logo_url: logoUrl.trim(),
                ...(prefixChanged ? { ticket_prefix: prefix } : {}),
            },
            {
                onSuccess: () =>
                    toast({ title: "organisation saved", tone: "success" }),
            }
        );
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Input
                label="name"
                value={name}
                disabled={!canManage}
                autoComplete="organization"
                onChange={setName}
            />
            <div className="space-y-1.5">
                <Input
                    label="logo address (optional)"
                    type="url"
                    placeholder="https://"
                    value={logoUrl}
                    disabled={!canManage}
                    onChange={setLogoUrl}
                />
                <p className="text-fg-faint text-meta">a link to an image.</p>
            </div>

            <div className="space-y-1.5">
                <Input
                    label="ticket key prefix"
                    className="w-32 font-mono"
                    value={prefix}
                    disabled={!canManage}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(value) => setPrefix(cleanTicketPrefix(value))}
                />
                {prefixProblem ? (
                    <p className="text-danger-text text-meta" role="alert">
                        {prefixProblem}
                    </p>
                ) : (
                    <p className="text-fg-muted text-meta" aria-live="polite">
                        the next ticket will be{" "}
                        <span className="text-fg font-mono">{nextKey}</span>.
                    </p>
                )}
                <p className="text-fg-faint text-meta measure">
                    2 to 5 letters or digits, starting with a letter.
                    {prefixChanged && !prefixProblem && lastNumber > 0 ? (
                        <>
                            {" "}
                            tickets you already have show the new prefix too:{" "}
                            <span className="font-mono">
                                {organisation.ticket_prefix}-{lastNumber}
                            </span>{" "}
                            becomes{" "}
                            <span className="font-mono">
                                {prefix}-{lastNumber}
                            </span>
                            . the numbers stay the same, and keys in jira,
                            linear or github don't change.
                        </>
                    ) : (
                        " changing it changes how every key is shown, including tickets you already have. the numbers stay the same."
                    )}
                </p>
            </div>

            <p className="text-fg-faint text-small">
                created {formatDate(organisation.created_at)},{" "}
                {organisation.member_count}{" "}
                {organisation.member_count === 1 ? "member" : "members"}. your
                role here is {organisation.role}.
            </p>

            {update.isError && (
                <p role="alert" className="text-danger-text text-small">
                    the organisation wasn't saved. {toUserMessage(update.error)}
                </p>
            )}

            {canManage ? (
                <Button
                    variant="primary"
                    type="submit"
                    disabled={!canSave}
                    loading={update.isPending}
                >
                    save changes
                </Button>
            ) : (
                <p className="text-fg-muted text-small">
                    owners and admins can change these.
                </p>
            )}
        </form>
    );
};

const OrganisationSection = () => {
    const { activeOrganisation } = useOrganisation();
    const { canManage } = useMyRole();

    if (!activeOrganisation) return null;

    return (
        <div className="space-y-6">
            <SectionIntro title="organisation">
                the name everyone sees in the switcher and on invitations, and
                the prefix every ticket key starts with.
            </SectionIntro>
            {/* remounted when the organisation changes or is saved, so the
                fields always start from what is stored */}
            <OrganisationForm
                key={`${activeOrganisation.id}:${activeOrganisation.name}:${activeOrganisation.logo_url}:${activeOrganisation.ticket_prefix}`}
                organisation={activeOrganisation}
                canManage={canManage}
            />
        </div>
    );
};

export default OrganisationSection;
