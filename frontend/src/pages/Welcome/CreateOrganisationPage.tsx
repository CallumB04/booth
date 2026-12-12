import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createOrganisation, type Organisation } from "../../api/organisations";
import { toUserMessage } from "../../api/errors";
import { qk } from "../../api/queryKeys";
import Button from "../../components/Button/Button";
import Disclosure from "../../components/Disclosure/Disclosure";
import Input from "../../components/Input/Input";
import LinkButton from "../../components/Button/LinkButton";
import AppShellSkeleton from "../../layout/AppShellSkeleton/AppShellSkeleton";
import { useOrganisation } from "../../contexts/OrganisationContext";
import { useUser } from "../../contexts/UserContext";
import usePageTitle from "../../hooks/usePageTitle";
import { readPendingInvite } from "../../util/pendingInvite";

const NEXT_STEPS = [
    {
        title: "connect where tickets go",
        body: "jira, linear or github. booth sends approved tickets there, nothing lives here.",
    },
    {
        title: "teach it your words",
        body: "the names, people and rules that turn a vague ask into the right ticket for the right owner.",
    },
    {
        title: "ask for something",
        body: "write it the way you would say it. you review what booth drafts before anything is sent.",
    },
];

// The first screen for someone with no organisation, and the form behind
// "create organisation" in the switcher (?new=1). One field, one button.
const CreateOrganisationPage = () => {
    usePageTitle("create organisation / booth");

    const navigate = useNavigate();
    const [params] = useSearchParams();
    const queryClient = useQueryClient();
    const { user } = useUser();
    const {
        organisations,
        organisationsLoading,
        hasNoOrganisations,
        setActiveOrganisation,
    } = useOrganisation();

    const [name, setName] = useState<string>("");
    const [logoUrl, setLogoUrl] = useState<string>("");

    const create = useMutation({
        mutationFn: () =>
            createOrganisation({
                name: name.trim(),
                ...(logoUrl.trim() ? { logo_url: logoUrl.trim() } : {}),
            }),
        onSuccess: (organisation) => {
            // into the list straight away, so the next page has an organisation
            // to render with instead of bouncing back here
            queryClient.setQueryData<Organisation[]>(
                qk.organisations(user?.id),
                (old) => [...(old ?? []), organisation]
            );
            queryClient.invalidateQueries({
                queryKey: qk.organisations(user?.id),
            });
            setActiveOrganisation(organisation);
            navigate("/requests");
        },
    });

    const pendingInvite = readPendingInvite();
    if (pendingInvite) {
        return <Navigate to={`/invite/${pendingInvite}`} replace />;
    }

    if (organisationsLoading) return <AppShellSkeleton />;

    // already in an organisation and not here on purpose
    const forced = params.get("new") === "1";
    if (!hasNoOrganisations && organisations.length > 0 && !forced) {
        return <Navigate to="/requests" replace />;
    }

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (name.trim() && !create.isPending) create.mutate();
    };

    return (
        <div className="mx-auto grid w-full max-w-270 gap-x-16 gap-y-12 p-6 pb-14 sm:px-8 sm:pt-12 lg:grid-cols-[5fr_4fr]">
            <div className="max-w-md space-y-8">
                <div className="space-y-3">
                    <h1 className="text-fg text-h2 type-heading lowercase">
                        {forced && !hasNoOrganisations
                            ? "create another organisation"
                            : "name your organisation"}
                    </h1>
                    <p className="text-fg-muted text-lead measure">
                        booth turns what people ask for into spec'd tickets and
                        sends them to the tracker your team already uses. an
                        organisation is the team it does that for.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                    <Input
                        label="organisation name"
                        placeholder="acme robotics"
                        value={name}
                        autoFocus
                        autoComplete="organization"
                        onChange={setName}
                    />

                    <Disclosure label="add a logo">
                        <div className="space-y-1.5">
                            <Input
                                label="logo address"
                                type="url"
                                placeholder="https://"
                                value={logoUrl}
                                onChange={setLogoUrl}
                            />
                            <p className="text-fg-faint text-meta">
                                a link to an image. it can be added or changed
                                later in settings.
                            </p>
                        </div>
                    </Disclosure>

                    {create.isError && (
                        <p role="alert" className="text-danger-text text-small">
                            the organisation wasn't created.{" "}
                            {toUserMessage(create.error)}
                        </p>
                    )}

                    <div className="flex items-center gap-2.5">
                        <Button
                            variant="primary"
                            type="submit"
                            disabled={!name.trim()}
                            loading={create.isPending}
                        >
                            create organisation
                        </Button>
                        {forced && !hasNoOrganisations && (
                            <LinkButton variant="ghost" to="/requests">
                                cancel
                            </LinkButton>
                        )}
                    </div>
                </form>
            </div>

            {/* What happens after, so the form is not a leap of faith */}
            <ol className="border-hairline self-start border-t lg:mt-3">
                {NEXT_STEPS.map((step, index) => (
                    <li
                        key={step.title}
                        className="border-hairline flex gap-4 border-b py-4"
                    >
                        <span className="text-fg-faint text-small w-4 shrink-0 tabular-nums">
                            {index + 1}
                        </span>
                        <span className="space-y-1">
                            <span className="text-fg text-body block font-medium">
                                {step.title}
                            </span>
                            <span className="text-fg-muted text-small block">
                                {step.body}
                            </span>
                        </span>
                    </li>
                ))}
            </ol>
        </div>
    );
};

export default CreateOrganisationPage;
