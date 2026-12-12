import { cn } from "../../util/cn";
import type { UserProfile } from "../../api/profiles";
import UserAvatar from "../UserAvatar/UserAvatar";

interface AvatarStackProps {
    className?: string;
    avatarClassName?: string; // classes for each avatar, e.g. the ring colour
    profiles: UserProfile[];
    max?: number; // profiles shown before the overflow count
}

// Overlapping row of avatars, ringed in the surface colour behind them
const AvatarStack = ({
    className,
    avatarClassName,
    profiles,
    max = 4,
}: AvatarStackProps) => {
    const shown = profiles.slice(0, max);
    const overflow = profiles.length - shown.length;

    return (
        <div className={cn("flex items-center", className)}>
            {shown.map((profile) => (
                <UserAvatar
                    key={profile.id}
                    profile={profile}
                    size="sm"
                    className={cn(
                        "ring-paper -ml-1.5 ring-2 first:ml-0",
                        avatarClassName
                    )}
                />
            ))}
            {overflow > 0 && (
                <span
                    className={cn(
                        "bg-surface-hover text-fg-muted ring-paper rounded-pill text-meta -ml-1.5 flex size-6.5 items-center justify-center ring-2",
                        avatarClassName
                    )}
                >
                    +{overflow}
                </span>
            )}
        </div>
    );
};

export default AvatarStack;
