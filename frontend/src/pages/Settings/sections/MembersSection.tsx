import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import type {
    OrganisationMember,
    OrganisationRole,
} from "../../../api/organisations";
import type { InviteRole, OrganisationInvite } from "../../../api/invites";
import { toUserMessage } from "../../../api/errors";
import Button from "../../../components/Button/Button";
import ConfirmPopup from "../../../components/ConfirmPopup/ConfirmPopup";
import Dropdown from "../../../components/Dropdown/Dropdown";
import ErrorState from "../../../components/ErrorState/ErrorState";
import Input from "../../../components/Input/Input";
import Panel from "../../../components/Panel/Panel";
import SkeletonRow from "../../../components/Skeleton/SkeletonRow";
import UserAvatar from "../../../components/UserAvatar/UserAvatar";
import useToast from "../../../components/Toast/useToast";
import { useOrganisation } from "../../../contexts/OrganisationContext";
import { usePopup } from "../../../contexts/PopupContext";
import { useUser } from "../../../contexts/UserContext";
import {
    useInviteMutations,
    useInvites,
    useMemberMutations,
    useMembers,
    useMyRole,
} from "../../../hooks/queries/useOrganisationAdmin";
import { formatDate, relativeTime } from "../../../util/date";
import { fullName } from "../../../util/people";
import SectionIntro from "./SectionIntro";

const ROLE_OPTIONS: { label: string; value: OrganisationRole }[] = [
    { label: "owner", value: "owner" },
    { label: "admin", value: "admin" },
    { label: "member", value: "member" },
];

const inviteLink = (token: string) =>
    `${window.location.origin}/invite/${token}`;

// Who is in the organisation and who has been asked to join. Roles are the
// owner's to change; removing people and inviting them is for owners and
// admins. Everyone else sees the list.
const MembersSection = () => {
    const navigate = useNavigate();
    const { toast } = useToast();
    const { pushPopup, popPopup } = usePopup();
    const { user } = useUser();
    const { activeOrganisation, setActiveOrganisation } = useOrganisation();
    const { isOwner, canManage } = useMyRole();

    const members = useMembers();
    const invites = useInvites();
    const { changeRole, remove } = useMemberMutations();
    const { create, revoke } = useInviteMutations();

    const [email, setEmail] = useState<string>("");
    const [inviteRole, setInviteRole] = useState<InviteRole>("member");

    const copyLink = async (invite: OrganisationInvite) => {
        try {
            await navigator.clipboard.writeText(inviteLink(invite.token));
            toast({
                title: "invite link copied",
                description: `send it to ${invite.email}. booth doesn't email it for you.`,
                tone: "success",
            });
        } catch {
            toast({
                title: "the link couldn't be copied",
                description:
                    "your browser blocked the clipboard. select the link in the list and copy it by hand.",
                tone: "attention",
            });
        }
    };

    const handleInvite = (event: FormEvent) => {
        event.preventDefault();
        if (!email.trim() || create.isPending) return;
        create.mutate(
            { email: email.trim(), role: inviteRole },
            {
                onSuccess: (invite) => {
                    setEmail("");
                    copyLink(invite);
                },
            }
        );
    };

    const confirmRemove = (member: OrganisationMember) => {
        const isSelf = member.user.id === user?.id;
        const name = fullName(member.user) || "this member";
        const orgName = activeOrganisation?.name ?? "the organisation";

        pushPopup(
            <ConfirmPopup
                title={isSelf ? `leave ${orgName}?` : `remove ${name}?`}
                description={
                    isSelf
                        ? "you lose access to its requests and tickets straight away. someone there would need to invite you back."
                        : `${name} loses access straight away and is taken out of every team. what they asked for and approved stays on record.`
                }
                confirmLabel={isSelf ? "leave organisation" : "remove member"}
                danger
                closePopup={popPopup}
                onConfirm={async () => {
                    try {
                        await remove.mutateAsync(member.user.id);
                    } catch (error) {
                        toast({
                            title: isSelf
                                ? "you're still in the organisation"
                                : `${name} wasn't removed`,
                            description: toUserMessage(error),
                            tone: "danger",
                        });
                        throw error;
                    }
                    if (isSelf) {
                        setActiveOrganisation(undefined);
                        toast({ title: `you left ${orgName}` });
                        navigate("/requests");
                    } else {
                        toast({ title: `removed ${name}` });
                    }
                }}
            />
        );
    };

    const setRole = (member: OrganisationMember, role: OrganisationRole) => {
        if (role === member.role) return;
        changeRole.mutate(
            { userId: member.user.id, role },
            {
                onError: (error) =>
                    toast({
                        title: "the role wasn't changed",
                        description: toUserMessage(error),
                        tone: "danger",
                    }),
            }
        );
    };

    const now = new Date().toISOString();

    return (
        <div className="space-y-8">
            <SectionIntro title="members">
                owners and admins review tickets and manage setup. members make
                requests and edit drafts. only owners change roles.
            </SectionIntro>

            {/* Members */}
            {members.error && !members.data ? (
                <ErrorState
                    title="couldn't load members"
                    error={members.error}
                    onRetry={members.refetch}
                    retrying={members.isRefetching}
                />
            ) : (
                <Panel
                    title="in this organisation"
                    count={members.data?.length}
                    className="overflow-visible"
                >
                    {members.isPending ? (
                        <div role="status" aria-label="loading members">
                            <SkeletonRow avatar />
                            <SkeletonRow avatar />
                            <SkeletonRow avatar />
                        </div>
                    ) : (
                        <ul>
                            {members.data.map((member) => {
                                const isSelf = member.user.id === user?.id;
                                // admins can't remove an owner; anyone can leave
                                const canRemove =
                                    isSelf ||
                                    (canManage &&
                                        (isOwner || member.role !== "owner"));
                                return (
                                    <li
                                        key={member.user.id}
                                        className="border-b-hairline flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b px-4 py-3 last:border-b-0"
                                    >
                                        <UserAvatar profile={member.user} />
                                        {/* wide enough that on a phone the
                                            controls wrap under the name
                                            instead of squeezing it */}
                                        <div className="min-w-44 flex-1">
                                            <p className="text-fg text-body truncate font-medium">
                                                {fullName(member.user) ||
                                                    "name not set yet"}
                                                {isSelf && (
                                                    <span className="text-fg-faint font-normal">
                                                        , you
                                                    </span>
                                                )}
                                            </p>
                                            <p
                                                className="text-fg-muted text-small truncate"
                                                title={
                                                    member.email || undefined
                                                }
                                            >
                                                {member.email && (
                                                    <>{member.email}, </>
                                                )}
                                                <span className="text-fg-faint">
                                                    joined{" "}
                                                    {formatDate(
                                                        member.joined_at
                                                    )}
                                                </span>
                                            </p>
                                        </div>
                                        {isOwner ? (
                                            <Dropdown
                                                size="sm"
                                                menuClassName="right-0 left-auto"
                                                options={ROLE_OPTIONS}
                                                value={member.role}
                                                disabled={changeRole.isPending}
                                                onChange={(value) =>
                                                    setRole(
                                                        member,
                                                        value as OrganisationRole
                                                    )
                                                }
                                            />
                                        ) : (
                                            <span className="text-fg-muted text-small">
                                                {member.role}
                                            </span>
                                        )}
                                        {canRemove && (
                                            <Button
                                                variant="ghost"
                                                size="xs"
                                                onClick={() =>
                                                    confirmRemove(member)
                                                }
                                            >
                                                {isSelf ? "leave" : "remove"}
                                            </Button>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Panel>
            )}

            {/* Invites */}
            {canManage ? (
                <div className="space-y-4">
                    <div className="space-y-1">
                        <h3 className="text-fg text-body font-medium">
                            invite someone
                        </h3>
                        <p className="text-fg-muted text-small measure">
                            booth doesn't send email. this makes a link that
                            lasts seven days: copy it and send it yourself.
                        </p>
                    </div>

                    <form
                        onSubmit={handleInvite}
                        className="flex flex-wrap items-end gap-2.5"
                        noValidate
                    >
                        <Input
                            containerClassName="min-w-56 flex-1"
                            label="their email"
                            type="email"
                            placeholder="sam@acme.test"
                            value={email}
                            autoComplete="off"
                            onChange={setEmail}
                        />
                        <Dropdown
                            containerClassName="w-32"
                            label="role"
                            options={ROLE_OPTIONS.filter(
                                (r) => r.value !== "owner"
                            )}
                            value={inviteRole}
                            onChange={(value) =>
                                setInviteRole(value as InviteRole)
                            }
                        />
                        <Button
                            variant="primary"
                            type="submit"
                            disabled={!email.trim()}
                            loading={create.isPending}
                        >
                            create invite link
                        </Button>
                    </form>

                    {create.isError && (
                        <p role="alert" className="text-danger-text text-small">
                            the invite wasn't created.{" "}
                            {toUserMessage(create.error)}
                        </p>
                    )}

                    {invites.error && !invites.data ? (
                        <ErrorState
                            title="couldn't load invites"
                            error={invites.error}
                            onRetry={invites.refetch}
                            retrying={invites.isRefetching}
                        />
                    ) : invites.isPending ? (
                        <Panel>
                            <div role="status" aria-label="loading invites">
                                <SkeletonRow avatar />
                            </div>
                        </Panel>
                    ) : invites.data.length === 0 ? (
                        <p className="text-fg-faint text-small">
                            no invites waiting to be accepted.
                        </p>
                    ) : (
                        <Panel
                            title="waiting to be accepted"
                            count={invites.data.length}
                        >
                            <ul>
                                {invites.data.map((invite) => {
                                    const expired = invite.expires_at <= now;
                                    return (
                                        <li
                                            key={invite.id}
                                            className="border-b-hairline space-y-2 border-b px-4 py-3 last:border-b-0"
                                        >
                                            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-fg text-body truncate font-medium">
                                                        {invite.email}
                                                    </p>
                                                    <p
                                                        className={
                                                            expired
                                                                ? "text-attention-text text-small"
                                                                : "text-fg-faint text-small"
                                                        }
                                                    >
                                                        {invite.role}, made{" "}
                                                        {relativeTime(
                                                            invite.created_at
                                                        )}
                                                        {expired
                                                            ? `, expired ${formatDate(invite.expires_at)}. revoke it and make a new one.`
                                                            : `, expires ${formatDate(invite.expires_at)}`}
                                                    </p>
                                                </div>
                                                {!expired && (
                                                    <Button
                                                        variant="secondary"
                                                        size="xs"
                                                        onClick={() =>
                                                            copyLink(invite)
                                                        }
                                                    >
                                                        copy link
                                                    </Button>
                                                )}
                                                <Button
                                                    variant="ghost"
                                                    size="xs"
                                                    aria-label={`revoke the invite for ${invite.email}`}
                                                    onClick={() =>
                                                        revoke.mutate(
                                                            invite.id,
                                                            {
                                                                onError: (
                                                                    error
                                                                ) =>
                                                                    toast({
                                                                        title: "the invite wasn't revoked",
                                                                        description:
                                                                            toUserMessage(
                                                                                error
                                                                            ),
                                                                        tone: "danger",
                                                                    }),
                                                            }
                                                        )
                                                    }
                                                >
                                                    revoke
                                                </Button>
                                            </div>
                                            {/* the link itself, for when the
                                                clipboard isn't available */}
                                            {!expired && (
                                                <p className="text-fg-muted text-meta font-mono break-all select-all">
                                                    {inviteLink(invite.token)}
                                                </p>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </Panel>
                    )}
                </div>
            ) : (
                <p className="text-fg-muted text-small">
                    owners and admins can invite people.
                </p>
            )}
        </div>
    );
};

export default MembersSection;
