import type { OrganisationMember } from "../api/organisations";
import type { UserProfile } from "../api/profiles";
import type { RequestRequester } from "../api/requests";

type Named = Pick<UserProfile, "first_name" | "last_name">;

// "Maya Chen", or whichever half of the name exists. Names keep their own
// case, they are stored values rather than interface copy.
export const fullName = (person: Named | null | undefined): string =>
    [person?.first_name, person?.last_name].filter(Boolean).join(" ");

// A name to show for a user id, falling back to something honest
export const nameOfMember = (
    members: OrganisationMember[] | undefined,
    userId: string | null | undefined,
    fallback = "someone who has left"
): string => {
    if (!userId) return "";
    const member = members?.find((m) => m.user.id === userId);
    if (!member) return fallback;
    return fullName(member.user) || member.email || "unnamed member";
};

// The avatar component wants a whole profile, a request only carries part
export const requesterProfile = (
    requester: RequestRequester | null
): UserProfile | undefined =>
    requester ? { ...requester, country: "", created_at: "" } : undefined;
