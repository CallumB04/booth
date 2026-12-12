export const getDaysAgoFromISO = (iso: string) => {
    // convert ISO string and current date to objects
    const input = new Date(iso);
    const now = new Date();

    // find difference between input and current time
    const diffMilliseconds = now.getTime() - input.getTime();
    const diffDays = Math.floor(diffMilliseconds / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "today";
    if (diffDays === 1) return "yesterday";
    return `${diffDays}d ago`;
};

// "just now", "5m ago", "3h ago", "yesterday", "4d ago", then a plain date.
// `now` is passed in by tests.
export const relativeTime = (iso: string, now: Date = new Date()): string => {
    const then = new Date(iso);
    const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
    if (Number.isNaN(seconds)) return "";
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "yesterday";
    if (days < 30) return `${days}d ago`;
    return formatDate(iso);
};

// "26 nov 2026"
export const formatDate = (iso: string): string =>
    new Date(iso)
        .toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
        })
        .toLowerCase();

// "26 nov 2026, 14:05"
export const formatDateTime = (iso: string): string =>
    new Date(iso)
        .toLocaleString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        })
        .toLowerCase();
