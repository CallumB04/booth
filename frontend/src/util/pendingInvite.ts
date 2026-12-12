// An invite link opened while signed out is remembered here, so the person
// lands back on it after signing in or creating an account. Session storage:
// it should not outlive the tab.
const KEY = "booth:pendingInvite";

export const rememberPendingInvite = (token: string) => {
    try {
        sessionStorage.setItem(KEY, token);
    } catch {
        // storage unavailable, the link still works if opened again
    }
};

export const readPendingInvite = (): string | null => {
    try {
        return sessionStorage.getItem(KEY);
    } catch {
        return null;
    }
};

export const clearPendingInvite = () => {
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        // nothing to clear
    }
};
