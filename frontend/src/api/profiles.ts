import { api } from ".";

// Models

export type UserProfile = {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string; // "" when there is no picture, so initials show
    country: string;
    created_at: string;
};

export type UpdateUserProfileRequest = {
    first_name?: string;
    last_name?: string;
    // a public URL in the avatars bucket under your own folder; null or ""
    // removes the picture
    avatar_url?: string | null;
    country?: string;
};

// API Calls

// Fetches user profile of the signed in user
export const fetchUserProfile = async () => {
    const res = await api.get<UserProfile>("/v1/profile");
    return res.data;
};

// Updates fields of the signed in user's profile, and receive new profile data
export const updateUserProfile = async (body: UpdateUserProfileRequest) => {
    const res = await api.patch<UserProfile>("/v1/profile", body);
    return res.data;
};
