import { api } from ".";
import { asArray } from "../util/api";
import type { CustomAppColor } from "../constants/colors";
import type { UserProfile } from "./profiles";

// Models

export type Team = {
    id: string;
    name: string;
    description: string;
    color: CustomAppColor;
    member_count: number;
    created_at: string; // ISO string
};

export type TeamMember = {
    user: UserProfile;
    joined_at: string; // ISO string
};

// API Calls

// Fetches all teams of the given organisation
export const fetchTeams = async (org_id: string) => {
    const res = await api.get<Team[]>("/v1/organisations/" + org_id + "/teams");
    return asArray(res.data);
};

// Fetches all members of an team
export const fetchTeamMembers = async (org_id: string, team_id: string) => {
    const res = await api.get<TeamMember[]>(
        "/v1/organisations/" + org_id + "/teams/" + team_id + "/members"
    );
    return asArray(res.data);
};

export type TeamBody = {
    name: string;
    description: string;
    color: CustomAppColor;
};

// Team writes are for owners and admins

export const createTeam = async (org_id: string, body: TeamBody) => {
    const res = await api.post<Team>(
        "/v1/organisations/" + org_id + "/teams",
        body
    );
    return res.data;
};

export const updateTeam = async (
    org_id: string,
    team_id: string,
    body: Partial<TeamBody>
) => {
    const res = await api.patch<Team>(
        "/v1/organisations/" + org_id + "/teams/" + team_id,
        body
    );
    return res.data;
};

export const deleteTeam = async (org_id: string, team_id: string) => {
    await api.delete("/v1/organisations/" + org_id + "/teams/" + team_id);
};

// The user must already be a member of the organisation
export const addTeamMember = async (
    org_id: string,
    team_id: string,
    user_id: string
) => {
    const res = await api.post<Team>(
        "/v1/organisations/" + org_id + "/teams/" + team_id + "/members",
        { user_id }
    );
    return res.data;
};

export const removeTeamMember = async (
    org_id: string,
    team_id: string,
    user_id: string
) => {
    await api.delete(
        "/v1/organisations/" +
            org_id +
            "/teams/" +
            team_id +
            "/members/" +
            user_id
    );
};
