import { useRef, useState, type FormEvent } from "react";
import { cn } from "../../util/cn";
import Button, { type ButtonSize } from "../Button/Button";
import Input from "../Input/Input";
import KeyHint from "../KeyHint/KeyHint";
import Popout from "../Popout/Popout";
import useClickOutside from "../../hooks/useClickOutside";
import {
    MAX_REJECT_REASON_LENGTH,
    REJECT_PRESETS,
    cleanReason,
} from "./rejectReasons";

interface RejectControlProps {
    className?: string;
    buttonClassName?: string;
    size?: ButtonSize;
    open: boolean; // controlled, so a keyboard shortcut can open it too
    disabled?: boolean;
    loading?: boolean;
    align?: "left" | "right"; // which edge of the button the prompt hangs from
    onOpenChange: (open: boolean) => void;
    onReject: (reason?: string) => void;
}

// "reject", with a chance to say why. Pressing it opens a small prompt rather
// than rejecting outright: one tap on a common reason, or type one, or press
// enter with nothing to reject without a reason. Escape backs out. The reason
// travels with the ticket so whoever asked can see why it stopped.
const RejectControl = ({
    className,
    buttonClassName,
    size = "sm",
    open,
    disabled,
    loading,
    align = "right",
    onOpenChange,
    onReject,
}: RejectControlProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [reason, setReason] = useState<string>("");

    const close = () => {
        setReason("");
        onOpenChange(false);
    };

    useClickOutside(containerRef, () => {
        if (open) close();
    });

    const confirm = (value: string) => {
        onReject(cleanReason(value));
        close();
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        confirm(reason);
    };

    return (
        <div
            ref={containerRef}
            className={cn("relative", className)}
            onKeyDown={(event) => {
                if (event.key === "Escape" && open) {
                    event.stopPropagation();
                    close();
                }
            }}
        >
            <Button
                variant="danger-ghost"
                size={size}
                className={buttonClassName}
                disabled={disabled}
                loading={loading}
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => (open ? close() : onOpenChange(true))}
            >
                reject
            </Button>

            {open && (
                <Popout
                    xPos={align}
                    yPos="bottom"
                    title="why is it being rejected? (optional)"
                    // a phone gets it pinned to the bottom edge, in reach of a thumb
                    className="w-84 font-sans max-sm:fixed max-sm:inset-x-3 max-sm:top-auto max-sm:bottom-3 max-sm:mt-0 max-sm:w-auto"
                    contentClassName="gap-3 p-3 pt-1.5"
                >
                    <div className="flex flex-wrap gap-1.5">
                        {REJECT_PRESETS.map((preset) => (
                            <button
                                key={preset}
                                type="button"
                                onClick={() => confirm(preset)}
                                className="border-control-border text-fg hover:bg-surface-hover hover:border-control-border-hover rounded-pill text-small h-8 cursor-pointer border px-2.5 transition-colors duration-(--dur-instant)"
                            >
                                {preset}
                            </button>
                        ))}
                    </div>
                    <form className="space-y-3" onSubmit={handleSubmit}>
                        <Input
                            aria-label="reason for rejecting"
                            placeholder="or say it in your own words"
                            value={reason}
                            autoFocus
                            onChange={(value) =>
                                setReason(
                                    value.slice(0, MAX_REJECT_REASON_LENGTH)
                                )
                            }
                        />
                        <div className="flex items-center justify-between gap-2">
                            <Button variant="ghost" size="sm" onClick={close}>
                                cancel
                            </Button>
                            <Button variant="danger" size="sm" type="submit">
                                {reason.trim()
                                    ? "reject"
                                    : "reject without a reason"}
                                <KeyHint keys={["enter"]} />
                            </Button>
                        </div>
                    </form>
                </Popout>
            )}
        </div>
    );
};

export default RejectControl;
