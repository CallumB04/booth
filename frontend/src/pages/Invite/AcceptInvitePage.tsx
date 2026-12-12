import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { acceptInvite, fetchInvitePreview } from "../../api/invites";
import type { Organisation } from "../../api/organisations";
import { toApiError, toUserMessage } from "../../api/errors";
import { qk } from "../../api/queryKeys";
import AppLogo from "../../components/AppLogo/AppLogo";
import Button from "../../components/Button/Button";
import Skeleton from "../../components/Skeleton/Skeleton";
import useToast from "../../components/Toast/useToast";
import SignupLoginPopup from "../../layout/Popups/SignupLoginPopup";
import { useOrganisation } from "../../contexts/OrganisationContext";
import { usePopup } from "../../contexts/PopupContext";
import { useUser } from "../../contexts/UserContext";
import usePageTitle from "../../hooks/usePageTitle";
import {
    clearPendingInvite,
    rememberPendingInvite,
} from "../../util/pendingInvite";

// Where an invite link lands. Signed out, it asks the person to sign in and
// remembers the link so they come back to it. Signed in, accepting is one
// deliberate click: opening a link should not join anything on its own.
const AcceptInvitePage = () => {
    usePageTitle("invitation / booth");

    const { token = "" } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const { pushPopup, popPopup } = usePopup();
    const { user, sessionLoading } = useUser();
    const { setActiveOrganisation } = useOrganisation();

    // kept until the invite is accepted or turned down, so signing in (which
    // lands on /requests) leads straight back here
    useEffect(() => {
        rememberPendingInvite(token);
    }, [token]);

    const accept = useMutation({
        mutationFn: () => acceptInvite(token),
        onSuccess: (organisation) => {
            clearPendingInvite();
            queryClient.setQueryData<Organisation[]>(
                qk.organisations(user?.id),
                (old) => [
                    ...(old ?? []).filter((o) => o.id !== organisation.id),
                    organisation,
                ]
            );
            queryClient.invalidateQueries({
                queryKey: qk.organisations(user?.id),
            });
            setActiveOrganisation(organisation);
            toast({
                title: `you joined ${organisation.name}`,
                tone: "success",
            });
            navigate("/requests", { replace: true });
        },
    });

    // Who is asking and into what, when the API can say. It is a courtesy:
    // without it the page still works, it just cannot name the organisation.
    const preview = useQuery({
        queryKey: ["invite-preview", token, user?.id],
        queryFn: () => fetchInvitePreview(token),
        enabled: !!user && !!token,
        retry: false,
        staleTime: 60_000,
    });
    const invite = preview.data;
    const spent = !!invite && (invite.expired || invite.accepted);
    const wrongAccount =
        !!invite &&
        !!invite.email &&
        !!user?.email &&
        invite.email.toLowerCase() !== user.email.toLowerCase();

    const leave = () => {
        clearPendingInvite();
        navigate(user ? "/requests" : "/", { replace: true });
    };

    const openAuth = (initialState: "signup" | "login") =>
        pushPopup(
            <SignupLoginPopup
                closePopup={popPopup}
                initialState={initialState}
            />
        );

    // a link that can never work again should stop following the person around
    const failure = accept.isError ? toApiError(accept.error) : null;
    // The preview answers 404 with a message for a token it does not know. A
    // server with no preview route at all answers 404 with none, and that
    // says nothing about the link.
    const previewFailure = preview.isError ? toApiError(preview.error) : null;
    const unknownLink =
        previewFailure?.status === 404 && !!previewFailure.message;
    const isDead =
        unknownLink || failure?.status === 404 || failure?.status === 409;
    useEffect(() => {
        if (isDead) clearPendingInvite();
    }, [isDead]);

    return (
        <div className="bg-paper flex min-h-screen w-full flex-col">
            <header className="border-b-hairline h-topbar flex shrink-0 items-center border-b px-5 sm:px-8">
                <Link
                    to="/"
                    className="rounded-control"
                    aria-label="booth home"
                >
                    <AppLogo />
                </Link>
            </header>

            <main className="mx-auto w-full max-w-xl flex-1 space-y-6 px-5 py-16 sm:px-8 sm:py-24">
                {sessionLoading || (!!user && preview.isLoading) ? (
                    <div
                        role="status"
                        aria-label="loading"
                        className="space-y-4"
                    >
                        <Skeleton className="h-9 w-72" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-9 w-40" />
                    </div>
                ) : isDead ? (
                    <>
                        <h1 className="text-fg text-h2 type-heading lowercase">
                            this invitation can't be used
                        </h1>
                        <p className="text-fg-muted text-lead measure">
                            {unknownLink || failure?.status === 404
                                ? "the link isn't one booth recognises. it may have been revoked, or part of it may be missing."
                                : toUserMessage(failure)}{" "}
                            ask whoever invited you for a new link.
                        </p>
                        <Button variant="secondary" onClick={leave}>
                            {user ? "go to booth" : "back to the home page"}
                        </Button>
                    </>
                ) : spent && invite ? (
                    <>
                        <h1 className="text-fg text-h2 type-heading lowercase">
                            {invite.accepted
                                ? "this invitation has already been used"
                                : "this invitation has expired"}
                        </h1>
                        <p className="text-fg-muted text-lead measure">
                            {invite.accepted
                                ? `someone has already joined ${invite.organisation_name} with this link. if that was you, it's in your organisation list.`
                                : `the link to join ${invite.organisation_name} is past its date.${invite.invited_by_name ? ` ask ${invite.invited_by_name} for a new one.` : " ask whoever invited you for a new one."}`}
                        </p>
                        <Button variant="secondary" onClick={leave}>
                            go to booth
                        </Button>
                    </>
                ) : (
                    <>
                        <h1 className="text-fg text-h2 type-heading">
                            {invite ? (
                                <>
                                    <span className="lowercase">join </span>
                                    {invite.organisation_name}
                                    <span className="lowercase"> on booth</span>
                                </>
                            ) : (
                                <span className="lowercase">
                                    you've been invited to an organisation
                                </span>
                            )}
                        </h1>
                        <p className="text-fg-muted text-lead measure">
                            {!user
                                ? "sign in or create an account to accept. booth keeps hold of this link and brings you back to it."
                                : invite
                                  ? `${invite.invited_by_name || "someone there"} invited you as ${invite.role === "admin" ? "an admin" : "a member"}. ${invite.role === "admin" ? "you'll be able to make requests, review and approve tickets, and manage the organisation." : "you'll be able to make requests and see the tickets drafted from them."}`
                                  : "accepting adds you to the organisation that made this link. you'll be able to make requests there and see what booth drafts from them."}
                        </p>

                        {wrongAccount && invite && (
                            <p className="bg-attention-tint text-attention-text text-small rounded-control measure px-3.5 py-2.5">
                                this invitation was made for {invite.email} and
                                you're signed in as {user?.email}. you can still
                                accept, or sign in with the other account first.
                            </p>
                        )}

                        {failure && (
                            <p
                                role="alert"
                                className="text-danger-text text-small"
                            >
                                the invitation wasn't accepted.{" "}
                                {toUserMessage(failure)}
                            </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5">
                            {user ? (
                                <Button
                                    variant="primary"
                                    loading={accept.isPending}
                                    onClick={() => accept.mutate()}
                                >
                                    accept invitation
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        variant="primary"
                                        onClick={() => openAuth("signup")}
                                    >
                                        create an account
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        onClick={() => openAuth("login")}
                                    >
                                        log in
                                    </Button>
                                </>
                            )}
                            <Button
                                variant="ghost"
                                disabled={accept.isPending}
                                onClick={leave}
                            >
                                not now
                            </Button>
                        </div>
                    </>
                )}
            </main>
        </div>
    );
};

export default AcceptInvitePage;
