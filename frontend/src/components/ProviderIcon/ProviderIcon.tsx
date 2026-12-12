import {
    AudioLinesIcon,
    GitBranchIcon,
    HashIcon,
    LayersIcon,
    MessageCircleIcon,
    MessagesSquareIcon,
    NotebookTextIcon,
    SquareKanbanIcon,
    type LucideIcon,
} from "lucide-react";
import { cn } from "../../util/cn";
import type { ConnectionProvider } from "../../api/connections";

export type IconProvider = ConnectionProvider | "discord";

interface ProviderIconProps {
    className?: string;
    provider: IconProvider;
    size?: number; // the icon, the tile is 12px larger
    bare?: boolean; // just the icon, no tile
}

// Generic glyphs on purpose. booth does not ship other companies' logos, the
// provider's name always sits beside the icon.
const ICONS: Record<IconProvider, LucideIcon> = {
    slack: HashIcon,
    teams: MessagesSquareIcon,
    discord: MessageCircleIcon,
    jira: SquareKanbanIcon,
    linear: LayersIcon,
    github: GitBranchIcon,
    notion: NotebookTextIcon,
    granola: AudioLinesIcon,
};

const ProviderIcon = ({
    className,
    provider,
    size = 16,
    bare,
}: ProviderIconProps) => {
    const Icon = ICONS[provider];

    if (bare) {
        return (
            <Icon
                size={size}
                strokeWidth={1.75}
                aria-hidden="true"
                className={cn("text-fg-muted shrink-0", className)}
            />
        );
    }

    return (
        <span
            aria-hidden="true"
            className={cn(
                "border-hairline bg-surface-sunken text-fg-muted rounded-control flex shrink-0 items-center justify-center border",
                className
            )}
            style={{ width: size + 12, height: size + 12 }}
        >
            <Icon size={size} strokeWidth={1.75} />
        </span>
    );
};

export default ProviderIcon;
