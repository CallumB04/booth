import type { ReactNode } from "react";
import { cn } from "../../util/cn";
import Button from "../Button/Button";
import KeyHint from "../KeyHint/KeyHint";
import useKeyboardShortcut from "../../hooks/useKeyboardShortcut";

export type ActionBarAction = {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
    keys?: string[]; // shortcut, shown as a KeyHint and registered globally
};

interface ActionBarProps {
    className?: string;
    primary: ActionBarAction;
    secondary?: ActionBarAction;
    meta?: ReactNode; // where things stand, e.g. "3 drafts, 1 approved"
}

// The page's decision, pinned to the bottom of the scroll area so it is never
// more than a glance away. At most two buttons. Shortcuts are ignored while
// typing and while a popup is open.
const ActionBar = ({ className, primary, secondary, meta }: ActionBarProps) => {
    useKeyboardShortcut(primary.keys, primary.onClick, {
        enabled: !primary.disabled && !primary.loading,
    });
    useKeyboardShortcut(secondary?.keys, () => secondary?.onClick(), {
        enabled:
            secondary !== undefined &&
            !secondary.disabled &&
            !secondary.loading,
    });

    return (
        <div
            className={cn(
                "bg-surface/95 border-hairline sticky bottom-0 z-10 border-t backdrop-blur",
                className
            )}
        >
            {/* the same column as the page above it, so the buttons sit
                under the content they act on rather than at the window edge */}
            <div className="mx-auto flex w-full max-w-270 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
                <div className="text-fg-muted text-small flex min-w-0 items-center gap-2.5 lowercase">
                    {meta}
                </div>
                <div className="flex shrink-0 items-center gap-2 max-sm:w-full">
                    {secondary && (
                        <Button
                            variant="secondary"
                            className="max-sm:h-10 max-sm:flex-1"
                            disabled={secondary.disabled}
                            loading={secondary.loading}
                            onClick={secondary.onClick}
                        >
                            {secondary.label}
                            {secondary.keys && (
                                <KeyHint keys={secondary.keys} />
                            )}
                        </Button>
                    )}
                    <Button
                        variant="primary"
                        className="max-sm:h-10 max-sm:flex-1"
                        disabled={primary.disabled}
                        loading={primary.loading}
                        onClick={primary.onClick}
                    >
                        {primary.label}
                        {primary.keys && (
                            <KeyHint
                                keys={primary.keys}
                                className="*:border-on-forest/30 *:text-on-forest *:bg-transparent"
                            />
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default ActionBar;
