import { useRef, useState } from "react";
import { cn } from "../../util/cn";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
    BellIcon,
    MenuIcon,
    MoonIcon,
    SearchIcon,
    SunIcon,
    XIcon,
} from "lucide-react";
import Breadcrumb, {
    type BreadcrumbItem,
} from "../../components/Breadcrumb/Breadcrumb";
import KeyHint from "../../components/KeyHint/KeyHint";
import UserAvatar from "../../components/UserAvatar/UserAvatar";
import NotificationsPopout from "../Popouts/NotificationsPopout";
import UserProfilePopout from "../Popouts/UserProfilePopout";
import { useSidebar } from "../../contexts/SidebarContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useUser } from "../../contexts/UserContext";
import useClickOutside from "../../hooks/useClickOutside";
import { fetchNotifications } from "../../api/notifications";
import { NAV_LINKS, getBreadcrumb } from "../../constants/navigation";

interface TopbarProps {
    className?: string;
    leaf?: string; // replaces the last breadcrumb item, e.g. a request's title
    openSearch?: () => void;
}

const ICON_BUTTON =
    "text-fg-muted hover:bg-surface-hover hover:text-fg rounded-control relative flex size-8 shrink-0 cursor-pointer items-center justify-center max-sm:size-10 transition-colors duration-(--dur-instant)";

const Topbar = ({ className, leaf, openSearch }: TopbarProps) => {
    const location = useLocation();
    const { user, userProfile } = useUser();
    const { theme, toggleTheme } = useTheme();
    const { isMobileSidebarOpen, toggleMobileSidebar } = useSidebar();

    const crumbs = getBreadcrumb(location.pathname);
    // a leaf is the name of the thing under the last section, added after it
    const trail = leaf ? [...crumbs, leaf] : crumbs;
    // anything above the current page that is a place in the rail links there
    const items: BreadcrumbItem[] = trail.map((label, index) => {
        const link = NAV_LINKS.find((l) => l.label === label);
        return index < trail.length - 1 && link
            ? { label, to: link.to }
            : label;
    });

    // User Profile Popout
    const [profilePopoutOpen, setProfilePopoutOpen] = useState<boolean>(false);
    const profilePopoutRef = useRef<HTMLDivElement>(null);
    useClickOutside(profilePopoutRef, () => setProfilePopoutOpen(false)); // close when click outside

    // Notifications Popout
    const [notificationsPopoutOpen, setNotificationsPopoutOpen] =
        useState<boolean>(false);
    // The popout closes itself on any press outside it, the bell included.
    // Remembering whether it was open when the press began lets the bell
    // close it, rather than close and at once reopen it.
    const bellPressedWhileOpen = useRef<boolean>(false);

    // Load notifications on component mount
    const {
        data: notifications,
        isLoading: notificationsLoading,
        error: notificationsError,
    } = useQuery({
        queryKey: ["notifications", user?.id], // refetch when user changes
        queryFn: async () => {
            const notis = await fetchNotifications();
            return notis ?? [];
        },
        enabled: !!user?.id, // only fetch if logged in
    });

    const hasUnread = !!notifications?.some((n) => !n.read);

    return (
        <header
            className={cn(
                "border-b-hairline bg-surface h-topbar flex shrink-0 items-center justify-between gap-4 border-b px-4 sm:px-5",
                className
            )}
        >
            <div className="flex min-w-0 items-center gap-2">
                {/* Opens the rail, only on small screens */}
                <button
                    type="button"
                    aria-label={
                        isMobileSidebarOpen ? "close menu" : "open menu"
                    }
                    aria-expanded={isMobileSidebarOpen}
                    onClick={toggleMobileSidebar}
                    className={cn(ICON_BUTTON, "-ml-1.5 lg:hidden")}
                >
                    {isMobileSidebarOpen ? (
                        <XIcon size={18} strokeWidth={1.75} />
                    ) : (
                        <MenuIcon size={18} strokeWidth={1.75} />
                    )}
                </button>

                {/* Where you are */}
                <Breadcrumb items={items} />
            </div>

            {/* Everything you can act on sits together on the right */}
            <div className="flex shrink-0 items-center gap-2 max-sm:gap-0.5">
                {/* Command palette */}
                <button
                    type="button"
                    onClick={openSearch}
                    className="border-hairline bg-surface-sunken text-fg-muted hover:border-hairline-strong rounded-control text-small mr-1 hidden h-8 w-56 cursor-pointer items-center gap-2 border pr-1.5 pl-2.5 transition-colors duration-(--dur-instant) sm:flex"
                >
                    <SearchIcon size={14} className="shrink-0" />
                    <span className="flex-1 truncate text-left">search</span>
                    <KeyHint keys={["mod", "k"]} className="*:bg-surface" />
                </button>
                <button
                    type="button"
                    aria-label="search"
                    onClick={openSearch}
                    className={cn(ICON_BUTTON, "sm:hidden")}
                >
                    <SearchIcon size={16} strokeWidth={1.75} />
                </button>

                {/* Light / dark */}
                <button
                    type="button"
                    aria-label={
                        theme === "light"
                            ? "switch to dark theme"
                            : "switch to light theme"
                    }
                    onClick={toggleTheme}
                    className={ICON_BUTTON}
                >
                    {theme === "light" ? (
                        <SunIcon size={16} strokeWidth={1.75} />
                    ) : (
                        <MoonIcon size={16} strokeWidth={1.75} />
                    )}
                </button>

                {/* Notifications, with popout menu */}
                <div className="relative">
                    <button
                        type="button"
                        aria-label={
                            hasUnread
                                ? "notifications, some unread"
                                : "notifications"
                        }
                        aria-haspopup="dialog"
                        aria-expanded={notificationsPopoutOpen}
                        onMouseDown={() => {
                            bellPressedWhileOpen.current =
                                notificationsPopoutOpen;
                        }}
                        onClick={() => {
                            setNotificationsPopoutOpen(
                                !bellPressedWhileOpen.current
                            );
                            bellPressedWhileOpen.current = false;
                        }}
                        className={ICON_BUTTON}
                    >
                        <BellIcon size={16} strokeWidth={1.75} />
                        {/* Unread marker. Amber: it is something waiting on you. */}
                        {hasUnread && (
                            <span className="bg-attention ring-surface rounded-pill absolute top-1.5 right-1.5 size-1.5 ring-2" />
                        )}
                    </button>
                    {notificationsPopoutOpen && (
                        <NotificationsPopout
                            notifications={notifications}
                            notificationsLoading={notificationsLoading}
                            notificationsError={notificationsError}
                            closePopout={() =>
                                setNotificationsPopoutOpen(false)
                            }
                        />
                    )}
                </div>

                {/* Account, with popout menu */}
                <div
                    className="relative flex items-center"
                    ref={profilePopoutRef}
                >
                    <UserAvatar
                        profile={userProfile}
                        size="lg"
                        className="max-sm:ml-1 max-sm:size-9"
                        onClick={() => setProfilePopoutOpen((prev) => !prev)}
                    />
                    {profilePopoutOpen && (
                        <UserProfilePopout
                            closePopout={() => setProfilePopoutOpen(false)}
                        />
                    )}
                </div>
            </div>
        </header>
    );
};

export default Topbar;
