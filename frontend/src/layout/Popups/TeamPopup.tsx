import { useState, type FormEvent } from "react";
import { CheckIcon } from "lucide-react";
import type { Team } from "../../api/teams";
import { toUserMessage } from "../../api/errors";
import Button from "../../components/Button/Button";
import ConfirmPopup from "../../components/ConfirmPopup/ConfirmPopup";
import Dropdown from "../../components/Dropdown/Dropdown";
import Input from "../../components/Input/Input";
import InputLabel from "../../components/Text/InputLabel";
import Navigator from "../../components/Navigator/Navigator";
import Popup from "../../components/Popup/Popup";
import PopupButtonsContainer from "../../components/Popup/PopupButtonsContainer";
import SkeletonRow from "../../components/Skeleton/SkeletonRow";
import TeamIcon from "../../components/TeamIcon/TeamIcon";
import Textarea from "../../components/Textarea/Textarea";
import UserAvatar from "../../components/UserAvatar/UserAvatar";
import useToast from "../../components/Toast/useToast";
import {
    ALL_CUSTOM_APP_COLORS,
    type CustomAppColor,
} from "../../constants/colors";
import { usePopup } from "../../contexts/PopupContext";
import { useMembers } from "../../hooks/queries/useOrganisationAdmin";
import {
    useTeamMembers,
    useTeamMutations,
    useTeams,
} from "../../hooks/queries/useTeams";
import { cn } from "../../util/cn";
import { fullName } from "../../util/people";

interface TeamPopupProps {
    team?: Team; // viewing or editing when given, creating otherwise
    canManage: boolean; // owners and admins may change teams
    initialTab?: "details" | "members";
    closePopup: () => void;
}

// Written out in full, tailwind only picks up literal class names
const SWATCHES: Record<CustomAppColor, string> = {
    blue: "bg-app-blue",
    green: "bg-app-green",
    purple: "bg-app-purple",
    cyan: "bg-app-cyan",
    orange: "bg-app-orange",
    slate: "bg-app-slate",
    red: "bg-app-red",
    pink: "bg-app-pink",
    amber: "bg-app-amber",
    teal: "bg-app-teal",
    violet: "bg-app-violet",
    sky: "bg-app-sky",
};

// A team is a routing group: somewhere a ticket can be sent that isn't one
// person. This one popup creates a team, edits it and manages who is in it.
const TeamPopup = ({
    team: initialTeam,
    canManage,
    initialTab = "details",
    closePopup,
}: TeamPopupProps) => {
    const { toast } = useToast();
    const { pushPopup, popPopup, clearPopupStack } = usePopup();
    const { data: teams } = useTeams();
    const { create, update, remove, addMember, removeMember } =
        useTeamMutations();

    // the popup was handed a snapshot, the list has the current team
    const team = initialTeam
        ? (teams?.find((t) => t.id === initialTeam.id) ?? initialTeam)
        : undefined;

    const [tab, setTab] = useState<"details" | "members">(initialTab);
    const [name, setName] = useState<string>(initialTeam?.name ?? "");
    const [description, setDescription] = useState<string>(
        initialTeam?.description ?? ""
    );
    const [color, setColor] = useState<CustomAppColor>(
        initialTeam?.color ?? "blue"
    );
    const [memberToAdd, setMemberToAdd] = useState<string>("");

    const { data: teamMembers, isPending: teamMembersLoading } = useTeamMembers(
        team?.id
    );
    const { data: orgMembers } = useMembers();

    const saving = create.isPending || update.isPending;
    const saveError = create.error ?? update.error;
    const isDirty =
        !team ||
        name.trim() !== team.name ||
        description.trim() !== team.description ||
        color !== team.color;

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!name.trim() || saving || !canManage) return;
        const body = {
            name: name.trim(),
            description: description.trim(),
            color,
        };
        if (team) {
            update.mutate(
                { id: team.id, body },
                {
                    onSuccess: () =>
                        toast({ title: "team saved", tone: "success" }),
                }
            );
        } else {
            create.mutate(body, { onSuccess: closePopup });
        }
    };

    const confirmDelete = () => {
        if (!team) return;
        pushPopup(
            <ConfirmPopup
                title={`delete ${team.name}?`}
                description="tickets and knowledge that point at this team lose the link. the people in it stay in the organisation. this can't be undone."
                confirmLabel="delete team"
                danger
                closePopup={popPopup}
                onConfirm={async () => {
                    try {
                        await remove.mutateAsync(team.id);
                    } catch (error) {
                        toast({
                            title: "the team wasn't deleted",
                            description: toUserMessage(error),
                            tone: "danger",
                        });
                        throw error;
                    }
                    toast({ title: `deleted ${team.name}` });
                    clearPopupStack();
                }}
            />
        );
    };

    const reportMemberError = (title: string) => (error: unknown) =>
        toast({ title, description: toUserMessage(error), tone: "danger" });

    const addable = (orgMembers ?? []).filter(
        (m) => !teamMembers?.some((tm) => tm.user.id === m.user.id)
    );

    return (
        <Popup
            className="max-h-[calc(100vh-3rem)] w-130 overflow-y-auto"
            title={team ? team.name : "new team"}
            description={
                team
                    ? `${team.member_count} ${team.member_count === 1 ? "member" : "members"}`
                    : "a group that tickets can be routed to"
            }
            headerIcon={
                team
                    ? {
                          icon: <TeamIcon team={team} size="lg" />,
                          bgClassName: "bg-transparent",
                      }
                    : undefined
            }
            capitalizeHeader
            closePopup={closePopup}
        >
            {team && (
                <Navigator
                    aria-label="team sections"
                    options={[
                        { label: "details", onClick: () => setTab("details") },
                        {
                            label: "members",
                            count: team.member_count,
                            onClick: () => setTab("members"),
                        },
                    ]}
                    activeLabel={tab}
                />
            )}

            {tab === "details" && (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <Input
                        label="name"
                        placeholder="backend"
                        value={name}
                        disabled={!canManage}
                        autoFocus={!team}
                        onChange={setName}
                    />
                    <Textarea
                        label="what it handles (optional)"
                        placeholder="apis, billing and the data pipeline"
                        rows={2}
                        value={description}
                        disabled={!canManage}
                        onChange={setDescription}
                    />

                    <div className="space-y-input-label">
                        <InputLabel text="colour" />
                        <div
                            role="radiogroup"
                            aria-label="colour"
                            className="flex flex-wrap gap-2"
                        >
                            {(ALL_CUSTOM_APP_COLORS as CustomAppColor[]).map(
                                (c) => (
                                    <button
                                        key={c}
                                        type="button"
                                        role="radio"
                                        aria-checked={c === color}
                                        aria-label={c}
                                        title={c}
                                        disabled={!canManage}
                                        onClick={() => setColor(c)}
                                        className={cn(
                                            "rounded-pill text-surface flex size-6 cursor-pointer items-center justify-center disabled:cursor-not-allowed",
                                            SWATCHES[c],
                                            c !== color &&
                                                "opacity-70 hover:opacity-100"
                                        )}
                                    >
                                        {c === color && (
                                            <CheckIcon
                                                size={13}
                                                strokeWidth={3}
                                            />
                                        )}
                                    </button>
                                )
                            )}
                        </div>
                    </div>

                    {saveError && (
                        <p role="alert" className="text-danger-text text-small">
                            the team wasn't saved. {toUserMessage(saveError)}
                        </p>
                    )}

                    {canManage ? (
                        <PopupButtonsContainer className="sm:justify-between">
                            {team ? (
                                <Button
                                    variant="danger-ghost"
                                    className="w-full sm:w-max"
                                    onClick={confirmDelete}
                                >
                                    delete team
                                </Button>
                            ) : (
                                <span />
                            )}
                            <Button
                                variant="primary"
                                type="submit"
                                className="w-full sm:w-max"
                                disabled={!name.trim() || !isDirty}
                                loading={saving}
                            >
                                {team ? "save changes" : "create team"}
                            </Button>
                        </PopupButtonsContainer>
                    ) : (
                        <p className="text-fg-muted text-small">
                            owners and admins can change teams.
                        </p>
                    )}
                </form>
            )}

            {tab === "members" && team && (
                <div className="space-y-4">
                    {canManage && (
                        <div className="flex items-end gap-2">
                            <Dropdown
                                containerClassName="min-w-0 flex-1"
                                label="add someone from the organisation"
                                placeholder={
                                    addable.length > 0
                                        ? "choose a member"
                                        : "everyone is already in this team"
                                }
                                disabled={addable.length === 0}
                                options={addable.map((m) => ({
                                    label: fullName(m.user) || "unnamed member",
                                    value: m.user.id,
                                    description: m.role,
                                }))}
                                value={memberToAdd}
                                onChange={setMemberToAdd}
                            />
                            <Button
                                variant="secondary"
                                disabled={!memberToAdd}
                                loading={addMember.isPending}
                                onClick={() =>
                                    addMember.mutate(
                                        {
                                            teamId: team.id,
                                            userId: memberToAdd,
                                        },
                                        {
                                            onSuccess: () => setMemberToAdd(""),
                                            onError: reportMemberError(
                                                "they weren't added to the team"
                                            ),
                                        }
                                    )
                                }
                            >
                                add
                            </Button>
                        </div>
                    )}

                    <div className="border-hairline rounded-card overflow-hidden border">
                        {teamMembersLoading ? (
                            <div role="status" aria-label="loading members">
                                <SkeletonRow avatar />
                                <SkeletonRow avatar />
                            </div>
                        ) : (teamMembers ?? []).length === 0 ? (
                            <p className="text-fg-muted text-small p-4">
                                nobody is in this team yet. a ticket routed here
                                has a team but no person to pick it up.
                            </p>
                        ) : (
                            <ul>
                                {(teamMembers ?? []).map((m) => (
                                    <li
                                        key={m.user.id}
                                        className="border-b-hairline flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0"
                                    >
                                        <UserAvatar
                                            profile={m.user}
                                            size="sm"
                                        />
                                        <span className="text-fg text-body min-w-0 flex-1 truncate">
                                            {fullName(m.user) ||
                                                "unnamed member"}
                                        </span>
                                        {canManage && (
                                            <Button
                                                variant="ghost"
                                                size="xs"
                                                onClick={() =>
                                                    removeMember.mutate(
                                                        {
                                                            teamId: team.id,
                                                            userId: m.user.id,
                                                        },
                                                        {
                                                            onError:
                                                                reportMemberError(
                                                                    "they weren't removed from the team"
                                                                ),
                                                        }
                                                    )
                                                }
                                            >
                                                remove
                                            </Button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            )}
        </Popup>
    );
};

export default TeamPopup;
