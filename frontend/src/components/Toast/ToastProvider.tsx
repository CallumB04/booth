import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { XIcon } from "lucide-react";
import { cn } from "../../util/cn";
import {
    ToastContext,
    type ToastOptions,
    type ToastTone,
} from "./toastContext";

type ToastItem = ToastOptions & { id: string; leaving: boolean };

const MAX_TOASTS = 3;
const EXIT_MS = 120; // matches float-exit

const TONE_BAR: Record<ToastTone, string> = {
    neutral: "bg-hairline-strong",
    success: "bg-brand",
    attention: "bg-attention",
    danger: "bg-danger",
};

// Errors stay longer, and anything with an action stays long enough to use it
const defaultDuration = (options: ToastOptions) => {
    if (options.tone === "danger") return 8000;
    if (options.action) return 6000;
    return 4000;
};

interface ToastCardProps {
    item: ToastItem;
    onDismiss: (id: string) => void;
}

const ToastCard = ({ item, onDismiss }: ToastCardProps) => {
    const [entered, setEntered] = useState<boolean>(false);
    const [paused, setPaused] = useState<boolean>(false);

    const duration = item.duration ?? defaultDuration(item);

    // the countdown restarts when the pointer leaves, simple and forgiving
    useEffect(() => {
        if (paused || duration === 0 || item.leaving) return;

        const timer = window.setTimeout(() => onDismiss(item.id), duration);
        return () => window.clearTimeout(timer);
    }, [paused, duration, item.id, item.leaving, onDismiss]);

    return (
        <div
            className={cn(
                "bg-float-bg border-float-border rounded-card shadow-float flex w-[min(360px,calc(100vw-32px))] gap-3 overflow-hidden border p-3.5",
                // only on the way in, so re-showing the region does not replay it
                !entered && !item.leaving && "float-enter",
                item.leaving && "float-exit"
            )}
            onAnimationEnd={() => setEntered(true)}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
        >
            <span
                aria-hidden="true"
                className={cn(
                    "rounded-pill w-1 shrink-0 self-stretch",
                    TONE_BAR[item.tone ?? "neutral"]
                )}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-fg text-small font-medium">{item.title}</p>
                {item.description && (
                    <p className="text-fg-muted text-small">
                        {item.description}
                    </p>
                )}
                {item.action && (
                    <button
                        type="button"
                        className="text-forest-text text-small rounded-machine mt-1 w-max cursor-pointer font-medium underline-offset-3 hover:underline"
                        onClick={() => {
                            item.action?.onClick();
                            onDismiss(item.id);
                        }}
                    >
                        {item.action.label}
                    </button>
                )}
            </div>
            <button
                type="button"
                aria-label="dismiss"
                className="text-fg-faint hover:text-fg rounded-control -mt-1 -mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center transition-colors duration-(--dur-instant)"
                onClick={() => onDismiss(item.id)}
            >
                <XIcon size={14} />
            </button>
        </div>
    );
};

// Holds the toasts and draws them bottom-left of the content, newest at the
// bottom, three at most.
//
// The region is a manual popover, which puts it in the browser's top layer.
// That is the only way to stay visible above a modal <dialog>, which is also
// in the top layer and would otherwise cover any z-index. The top layer stacks
// in the order things were shown, so the region is re-shown whenever a toast
// arrives or a dialog opens. One limit remains: while a modal dialog is open
// the rest of the page is inert, so a toast can be read but its buttons cannot
// be pressed until the dialog closes.
export const ToastProvider = ({ children }: { children: ReactNode }) => {
    const [items, setItems] = useState<ToastItem[]>([]);
    const regionRef = useRef<HTMLDivElement>(null);
    const nextId = useRef<number>(0);

    const dismiss = useCallback((id: string) => {
        // play the exit, then drop it
        setItems((prev) =>
            prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
        );
        window.setTimeout(
            () => setItems((prev) => prev.filter((t) => t.id !== id)),
            EXIT_MS
        );
    }, []);

    const toast = useCallback((options: ToastOptions) => {
        nextId.current += 1;
        const id = `toast-${nextId.current}`;

        setItems((prev) =>
            [...prev, { ...options, id, leaving: false }].slice(-MAX_TOASTS)
        );

        return id;
    }, []);

    const newestId = items[items.length - 1]?.id;
    const hasItems = items.length > 0;

    // Bring the region to the front of the top layer
    const raise = useCallback(() => {
        const region = regionRef.current;
        if (!region || typeof region.showPopover !== "function") return;

        if (region.matches(":popover-open")) region.hidePopover();
        region.showPopover();
    }, []);

    // on every new toast, and put it away when the last one goes
    useEffect(() => {
        const region = regionRef.current;
        if (!region || typeof region.showPopover !== "function") return;

        if (newestId) {
            raise();
        } else if (region.matches(":popover-open")) {
            region.hidePopover();
        }
    }, [newestId, raise]);

    // and whenever a dialog opens over a toast that is already showing
    useEffect(() => {
        if (!hasItems) return;

        const observer = new MutationObserver((mutations) => {
            const dialogOpened = mutations.some(
                (m) => m.target instanceof HTMLDialogElement && m.target.open
            );
            if (dialogOpened) raise();
        });
        observer.observe(document.body, {
            subtree: true,
            attributes: true,
            attributeFilter: ["open"],
        });

        return () => observer.disconnect();
    }, [hasItems, raise]);

    // Escape dismisses the newest toast, unless a dialog wants the key
    useEffect(() => {
        if (!newestId) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            if (document.querySelector("dialog[open]")) return;
            dismiss(newestId);
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [newestId, dismiss]);

    const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                ref={regionRef}
                popover="manual"
                role="region"
                aria-label="notifications"
                className="toast-region fixed inset-auto z-(--z-toast) m-0 overflow-visible border-0 bg-transparent p-0"
            >
                <div
                    role="status"
                    aria-live="polite"
                    className="flex flex-col gap-2"
                >
                    {items.map((item) => (
                        <ToastCard
                            key={item.id}
                            item={item}
                            onDismiss={dismiss}
                        />
                    ))}
                </div>
            </div>
        </ToastContext.Provider>
    );
};
