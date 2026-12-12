import {
    InboxIcon,
    LibraryBigIcon,
    MessageSquareTextIcon,
    PlugIcon,
    SendIcon,
    SettingsIcon,
} from "lucide-react";
import type { ReactNode } from "react";

export const NAV_ICON_SIZE = 16;
const NAV_ICON_STROKE = 1.75;

// Counts the rail can show beside a link. The app layout resolves each key to
// a number, a link without a key never shows a badge.
export type NavCountKey = "inbox";

export type NavLink = {
    label: string;
    to: string;
    icon: ReactNode;
    countKey?: NavCountKey;
};

// Single source of truth for the sidebar, the breadcrumb and the command
// palette. One flat list, in the order the work happens: ask, review, sent,
// then the things you set up once.
export const NAV_LINKS: NavLink[] = [
    {
        label: "requests",
        to: "/requests",
        icon: (
            <MessageSquareTextIcon
                size={NAV_ICON_SIZE}
                strokeWidth={NAV_ICON_STROKE}
            />
        ),
    },
    {
        label: "inbox",
        to: "/inbox",
        icon: <InboxIcon size={NAV_ICON_SIZE} strokeWidth={NAV_ICON_STROKE} />,
        countKey: "inbox",
    },
    {
        label: "sent",
        to: "/sent",
        icon: <SendIcon size={NAV_ICON_SIZE} strokeWidth={NAV_ICON_STROKE} />,
    },
    {
        label: "knowledge",
        to: "/knowledge",
        icon: (
            <LibraryBigIcon
                size={NAV_ICON_SIZE}
                strokeWidth={NAV_ICON_STROKE}
            />
        ),
    },
    {
        label: "connections",
        to: "/connections",
        icon: <PlugIcon size={NAV_ICON_SIZE} strokeWidth={NAV_ICON_STROKE} />,
    },
    {
        label: "settings",
        to: "/settings",
        icon: (
            <SettingsIcon size={NAV_ICON_SIZE} strokeWidth={NAV_ICON_STROKE} />
        ),
    },
];

// Pages reachable without a sidebar entry still need a breadcrumb
const EXTRA_CRUMBS: Record<string, string[]> = {
    "/new": ["requests", "new request"],
    "/welcome": ["create organisation"],
    "/invite": ["invitation"],
    "/design": ["design"],
};

// Is the path this route or something beneath it? "/requests/abc" is under
// "/requests", "/requests-old" is not.
const isUnder = (pathname: string, route: string) =>
    pathname === route || pathname.startsWith(route + "/");

export const isNavLinkActive = (link: NavLink, pathname: string) =>
    isUnder(pathname, link.to);

// The link a path belongs to, the longest matching route wins
export const getNavLink = (pathname: string): NavLink | undefined =>
    NAV_LINKS.filter((link) => isUnder(pathname, link.to)).sort(
        (a, b) => b.to.length - a.to.length
    )[0];

// Trail for the topbar, root first. A page can pass its own last item (a
// request's title, say) through the Topbar's `leaf` prop.
export const getBreadcrumb = (pathname: string): string[] => {
    const link = getNavLink(pathname);

    if (link) {
        const rest = pathname.slice(link.to.length).split("/").filter(Boolean);
        if (rest.length === 0) return [link.label];

        // sections of knowledge and settings are named in the URL, anything
        // else under a link is an id and is not worth showing
        const named = link.to === "/knowledge" || link.to === "/settings";
        return named ? [link.label, decodeURIComponent(rest[0])] : [link.label];
    }

    const extra = Object.entries(EXTRA_CRUMBS)
        .filter(([route]) => isUnder(pathname, route))
        .sort(([a], [b]) => b.length - a.length)[0];

    return extra ? extra[1] : [];
};
