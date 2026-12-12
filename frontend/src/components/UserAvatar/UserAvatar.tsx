import { useState } from "react";
import { cn } from "../../util/cn";
import type { UserProfile } from "../../api/profiles";
import { UserIcon } from "lucide-react";
import { Link } from "react-router-dom";

type UserAvatarSize = "xl" | "lg" | "default" | "sm" | "xs";

interface UserAvatarProps {
    className?: string;
    profile: UserProfile | undefined;
    size?: UserAvatarSize;
    to?: string;
    onClick?: () => void;
}

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
    xl: "size-16 text-h4",
    lg: "size-8 text-small",
    default: "size-7 text-meta",
    sm: "size-6 text-meta",
    xs: "size-5 text-meta",
};

const initialsOf = (profile: UserProfile) =>
    (
        (profile.first_name[0] ?? "") + (profile.last_name[0] ?? "")
    ).toLowerCase();

const nameOf = (profile: UserProfile | undefined) =>
    profile
        ? [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
          "unnamed member"
        : "account";

// A person: their picture when they have one, otherwise their initials on
// mint. A picture that fails to load falls back to the initials. A link with
// `to`, a button with `onClick`, otherwise plain.
const UserAvatar = ({
    className,
    profile,
    size = "default",
    to,
    onClick,
}: UserAvatarProps) => {
    // remembers the address that failed, so a new picture gets its own try
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
    const url = profile?.avatar_url?.trim() || "";
    const showImage = !!url && failedUrl !== url;
    const interactive = !!(to || onClick);

    const classes = cn(
        "bg-mint text-forest-text rounded-pill relative flex shrink-0 items-center justify-center overflow-hidden font-medium transition-colors duration-(--dur-instant) select-none",
        SIZE_CLASSES[size],
        interactive && "hover:bg-mint-strong cursor-pointer",
        className
    );

    const fallback =
        profile && initialsOf(profile) ? (
            initialsOf(profile)
        ) : (
            <UserIcon size={size === "xl" ? 24 : 13} />
        );

    // The initials are always there; the picture fades in over them once it
    // has actually arrived, so a slow or blocked image never leaves a blank.
    const contents = (
        <>
            {fallback}
            {showImage && (
                <img
                    src={url}
                    // the wrapper carries the name, as a label or role="img"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className={cn(
                        "absolute inset-0 size-full object-cover transition-opacity duration-(--dur-quick)",
                        loadedUrl === url ? "opacity-100" : "opacity-0"
                    )}
                    onLoad={() => setLoadedUrl(url)}
                    onError={() => setFailedUrl(url)}
                />
            )}
        </>
    );

    if (to) {
        return (
            <Link
                to={to}
                className={classes}
                aria-label={nameOf(profile)}
                title={nameOf(profile)}
                onClick={onClick}
            >
                {contents}
            </Link>
        );
    }

    if (onClick) {
        return (
            <button
                type="button"
                className={classes}
                aria-label={nameOf(profile)}
                onClick={onClick}
            >
                {contents}
            </button>
        );
    }

    return (
        <span
            className={classes}
            title={profile ? nameOf(profile) : undefined}
            role="img"
            aria-label={profile ? nameOf(profile) : "nobody"}
        >
            {contents}
        </span>
    );
};

export default UserAvatar;
