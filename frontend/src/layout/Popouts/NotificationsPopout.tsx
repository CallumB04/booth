import { useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import Popout from "../../components/Popout/Popout";
import {
    ArchiveIcon,
    BellIcon,
    Building2Icon,
    CircleCheckIcon,
    InboxIcon,
    SendIcon,
    SproutIcon,
} from "lucide-react";
import useClickOutside from "../../hooks/useClickOutside";
import useKeyboardShortcut from "../../hooks/useKeyboardShortcut";
import { cn } from "../../util/cn";
import {
    markNotificationAsRead,
    setNotificationAsArchived,
    type Notification,
    type NotificationType,
} from "../../api/notifications";
import { formatDateTime, relativeTime } from "../../util/date";
import LoadingSpinner from "../../components/LoadingSpinner/LoadingSpinner";

interface NotificationsPopoutProps {
    className?: string;
    notifications: Notification[] | undefined;
    notificationsLoading: boolean;
    notificationsError: Error | null;
    closePopout: () => void;
}

type NotificationLook = {
    icon: ReactNode;
    tone: "mint" | "attention" | "neutral";
    to?: string; // where pressing it goes, when there is somewhere useful
    go?: string; // what that place is called, for the row's label
};

const ICON = { size: 15, strokeWidth: 1.75 };

// How each kind of notification is drawn and where it leads. Amber is kept
// for the one kind that is waiting on the reader. Anything booth does not
// recognise yet gets a plain bell rather than being dropped.
const lookOf = (type: NotificationType): NotificationLook => {
    switch (type) {
        case "welcome":
            return { icon: <SproutIcon {...ICON} />, tone: "mint" };
        case "org-invite":
            return { icon: <Building2Icon {...ICON} />, tone: "neutral" };
        case "ticket-needs-review":
            return {
                icon: <InboxIcon {...ICON} />,
                tone: "attention",
                to: "/inbox",
                go: "open the inbox",
            };
        case "request-ready":
            return {
                icon: <CircleCheckIcon {...ICON} />,
                tone: "neutral",
                to: "/requests?status=ready",
                go: "see what's ready to send",
            };
        case "ticket-sent":
            return {
                icon: <SendIcon {...ICON} />,
                tone: "mint",
                to: "/sent",
                go: "open the sent log",
            };
        default:
            return { icon: <BellIcon {...ICON} />, tone: "neutral" };
    }
};

const TONE_CLASSES: Record<NotificationLook["tone"], string> = {
    mint: "bg-mint text-forest-text",
    attention: "bg-attention-tint text-attention-text",
    neutral: "bg-surface-hover text-fg-muted",
};

type NotificationView = "new" | "read" | "archived";

const EMPTY_VIEW: Record<NotificationView, string> = {
    new: "you're up to date",
    read: "nothing read yet",
    archived: "nothing archived",
};

const NotificationsPopout = ({
    className,
    notifications,
    notificationsLoading,
    notificationsError,
    closePopout,
}: NotificationsPopoutProps) => {
    const popoutRef = useRef<HTMLDivElement>(null);
    const queryClient = useQueryClient();

    const [view, setView] = useState<NotificationView>("new");

    // Seen is read: closing the popout marks what was new, then asks again so
    // the bell's dot and the tabs agree with the server.
    const handleMarkAllNotificationsAsRead = () => {
        const unread = notifications?.filter((n) => !n.read) ?? [];
        if (unread.length === 0) return;
        Promise.allSettled(
            unread.map((n) => markNotificationAsRead(n.id))
        ).then(() =>
            queryClient.invalidateQueries({ queryKey: ["notifications"] })
        );
    };

    const handleClosePopout = () => {
        closePopout();
        handleMarkAllNotificationsAsRead();
    };

    useClickOutside(popoutRef, handleClosePopout); // close when click outside
    useKeyboardShortcut(["esc"], handleClosePopout);

    const filteredNotifications = useMemo(() => {
        switch (view) {
            case "new":
                return notifications?.filter((n) => !n.read);
            case "read":
                return notifications?.filter((n) => n.read && !n.archived);
            case "archived":
                return notifications?.filter((n) => n.archived);
            default:
                return notifications;
        }
    }, [notifications, view]);

    return (
        <Popout
            xPos="left"
            yPos="bottom"
            className={cn(
                "flex h-96 w-92 max-w-[calc(100vw-1.5rem)] flex-col max-sm:fixed max-sm:top-(--topbar-height) max-sm:right-3 max-sm:mt-1.5",
                className
            )}
            contentClassName="p-0"
            ref={popoutRef}
            title="notifications"
        >
            {/* View tabs */}
            <div className="border-b-hairline flex items-center gap-1 border-b px-2 pt-1 pb-2">
                <NotificationViewOption
                    label="new"
                    active={view === "new"}
                    onClick={() => setView("new")}
                />
                <NotificationViewOption
                    label="read"
                    active={view === "read"}
                    onClick={() => setView("read")}
                />
                <NotificationViewOption
                    label="archived"
                    active={view === "archived"}
                    onClick={() => setView("archived")}
                />
            </div>
            {/* Content */}
            {notificationsLoading ? (
                <div
                    role="status"
                    aria-label="loading notifications"
                    className="flex flex-1 items-center justify-center"
                >
                    <LoadingSpinner variant="surface" />
                </div>
            ) : notificationsError && !notifications ? (
                <div className="flex flex-1 flex-col justify-center gap-1 px-5 pb-8">
                    <p className="text-fg text-small font-medium">
                        notifications couldn't be loaded
                    </p>
                    <p className="text-fg-muted text-small">
                        close this and open it again to retry.
                    </p>
                </div>
            ) : filteredNotifications && filteredNotifications?.length >= 1 ? (
                <div className="flex-1 overflow-y-auto">
                    {filteredNotifications.map((n) => (
                        <NotificationPopoutItem
                            notification={n}
                            key={n.id}
                            onNavigate={handleClosePopout}
                        />
                    ))}
                </div>
            ) : (
                <div className="text-fg-muted flex flex-1 flex-col items-center justify-center gap-2 pb-10">
                    <BellIcon
                        size={22}
                        strokeWidth={1.5}
                        className="text-fg-faint"
                    />
                    <p className="text-small lowercase">{EMPTY_VIEW[view]}</p>
                </div>
            )}
        </Popout>
    );
};

// One notification. Where it has somewhere useful to lead, the text is a
// button that goes there; archiving is a separate, smaller control beside it.
const NotificationPopoutItem = ({
    notification,
    onNavigate,
}: {
    notification: Notification;
    onNavigate: () => void;
}) => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const look = lookOf(notification.type);

    const handleArchiveNotification = async () => {
        // Mark notification as archived and read
        await setNotificationAsArchived(notification.id);
        await markNotificationAsRead(notification.id);

        // Refetch notifications from Supabase
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };

    const body = (
        <>
            <span className="flex items-center gap-2">
                {!notification.read && (
                    <span className="bg-attention rounded-pill size-1.5 shrink-0" />
                )}
                {notification.archived && (
                    <span className="text-fg-faint text-meta lowercase">
                        archived,
                    </span>
                )}
                <time
                    dateTime={notification.created_at}
                    title={formatDateTime(notification.created_at)}
                    className="text-fg-faint text-meta"
                >
                    {relativeTime(notification.created_at)}
                </time>
            </span>
            <span className="text-fg text-small block leading-snug">
                {notification.description}
            </span>
        </>
    );

    return (
        <div
            className={cn(
                "border-b-hairline group hover:bg-surface-hover flex w-full items-start gap-3 border-b px-3.5 py-3 transition-colors duration-(--dur-instant) last:border-b-0",
                !notification.read && "bg-mint/50"
            )}
        >
            <div
                className={cn(
                    "rounded-pill flex size-8 shrink-0 items-center justify-center",
                    TONE_CLASSES[look.tone]
                )}
            >
                {look.icon}
            </div>
            {look.to ? (
                <button
                    type="button"
                    title={look.go}
                    className="rounded-machine flex min-w-0 flex-1 cursor-pointer flex-col gap-1 text-left"
                    onClick={() => {
                        onNavigate();
                        if (look.to) navigate(look.to);
                    }}
                >
                    {body}
                </button>
            ) : (
                <div className="flex min-w-0 flex-1 flex-col gap-1">{body}</div>
            )}
            {!notification.archived && (
                <button
                    type="button"
                    className="text-fg-faint hover:text-fg hover:bg-surface-sunken rounded-control flex size-8 shrink-0 cursor-pointer items-center justify-center opacity-0 transition-opacity duration-(--dur-instant) group-hover:opacity-100 focus-visible:opacity-100 max-lg:opacity-100"
                    title="archive"
                    aria-label="archive"
                    onClick={handleArchiveNotification}
                >
                    <ArchiveIcon size={14} />
                </button>
            )}
        </div>
    );
};

const NotificationViewOption = ({
    label,
    active,
    onClick,
}: {
    label: NotificationView;
    active: boolean;
    onClick: () => void;
}) => {
    return (
        <button
            type="button"
            aria-pressed={active}
            className={cn(
                "rounded-control text-small h-8 px-2.5 lowercase transition-colors duration-(--dur-instant)",
                active
                    ? "bg-surface-hover text-fg font-medium select-none"
                    : "text-fg-muted hover:text-fg cursor-pointer"
            )}
            onClick={onClick}
        >
            {label}
        </button>
    );
};

export default NotificationsPopout;
