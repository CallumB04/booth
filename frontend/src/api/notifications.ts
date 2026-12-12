// Models

import { api } from ".";
import { asArray } from "../util/api";

// The types booth knows how to draw. The API may send others as it grows;
// those arrive as plain strings and are shown with a neutral icon.
export type KnownNotificationType =
    | "welcome"
    | "org-invite"
    | "ticket-needs-review"
    | "ticket-sent"
    | "request-ready";

export type NotificationType = KnownNotificationType | (string & {});

export type Notification = {
    id: string;
    type: NotificationType;
    description: string;
    read: boolean;
    archived: boolean;
    created_at: string; // ISO string
};

// API Calls

// Fetches all notifications belonging to the signed in user
export const fetchNotifications = async () => {
    const res = await api.get<Notification[]>("/v1/notifications");
    return asArray(res.data);
};

// Marks notification as read
export const markNotificationAsRead = async (id: string) => {
    const res = await api.patch<Notification>("/v1/notifications/" + id);
    return res.data;
};

// Set notification as archived
export const setNotificationAsArchived = async (id: string) => {
    const res = await api.delete<Notification>("/v1/notifications/" + id);
    return res.data;
};
