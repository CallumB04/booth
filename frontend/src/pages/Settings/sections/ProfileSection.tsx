import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateUserProfile, type UserProfile } from "../../../api/profiles";
import { toUserMessage } from "../../../api/errors";
import { qk } from "../../../api/queryKeys";
import Button from "../../../components/Button/Button";
import Dropdown from "../../../components/Dropdown/Dropdown";
import Input from "../../../components/Input/Input";
import SkeletonText from "../../../components/Skeleton/SkeletonText";
import useToast from "../../../components/Toast/useToast";
import { ALL_COUNTRIES } from "../../../constants/countries";
import { useUser } from "../../../contexts/UserContext";
import useOrgId from "../../../hooks/queries/useOrgId";
import AvatarControl from "./AvatarControl";
import SectionIntro from "./SectionIntro";

interface ProfileFormProps {
    profile: UserProfile;
    email: string | undefined;
}

const ProfileForm = ({ profile, email }: ProfileFormProps) => {
    const { toast } = useToast();
    const { refetchUserProfile } = useUser();
    const orgId = useOrgId();
    const queryClient = useQueryClient();

    const [firstName, setFirstName] = useState<string>(profile.first_name);
    const [lastName, setLastName] = useState<string>(profile.last_name);
    const [country, setCountry] = useState<string>(profile.country);

    const save = useMutation({
        mutationFn: () =>
            updateUserProfile({
                first_name: firstName.trim(),
                last_name: lastName.trim(),
                country,
            }),
        onSuccess: () => {
            refetchUserProfile();
            // names shown in member lists and pickers come from here too
            queryClient.invalidateQueries({ queryKey: qk.members(orgId) });
            toast({ title: "profile saved", tone: "success" });
        },
    });

    const isDirty =
        firstName.trim() !== profile.first_name ||
        lastName.trim() !== profile.last_name ||
        country !== profile.country;

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!isDirty || !firstName.trim() || save.isPending) return;
        save.mutate();
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
                <Input
                    label="first name"
                    value={firstName}
                    autoComplete="given-name"
                    onChange={setFirstName}
                />
                <Input
                    label="last name (optional)"
                    value={lastName}
                    autoComplete="family-name"
                    onChange={setLastName}
                />
            </div>
            <Dropdown
                label="country (optional)"
                placeholder="choose a country"
                options={ALL_COUNTRIES}
                value={country}
                onChange={setCountry}
            />

            {email && (
                <p className="text-fg-faint text-small">
                    signed in as {email}. the address can't be changed here.
                </p>
            )}

            {save.isError && (
                <p role="alert" className="text-danger-text text-small">
                    your profile wasn't saved. {toUserMessage(save.error)}
                </p>
            )}

            <Button
                variant="primary"
                type="submit"
                disabled={!isDirty || !firstName.trim()}
                loading={save.isPending}
            >
                save changes
            </Button>
        </form>
    );
};

const ProfileSection = () => {
    const { user, userProfile } = useUser();

    return (
        <div className="space-y-6">
            <SectionIntro title="profile">
                your name is how teammates see who asked for what, and who
                approved it.
            </SectionIntro>
            {userProfile ? (
                <>
                    <AvatarControl profile={userProfile} />
                    <ProfileForm
                        key={`${userProfile.first_name}:${userProfile.last_name}:${userProfile.country}`}
                        profile={userProfile}
                        email={user?.email}
                    />
                </>
            ) : (
                <SkeletonText lines={4} />
            )}
        </div>
    );
};

export default ProfileSection;
