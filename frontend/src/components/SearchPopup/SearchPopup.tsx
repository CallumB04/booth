import {
    useEffect,
    useId,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import { cn } from "../../util/cn";
import { SearchIcon } from "lucide-react";
import SearchPopupItem from "./SearchPopupItem";

export type SearchOption = {
    label: string;
    value: string; // unique across every group, a path for "go to" options
    meta?: string; // right hand hint, e.g. the section the page sits in
    metaMono?: boolean; // the hint is a machine identifier, e.g. ACM-142
    keywords?: string; // also matched when filtering, never shown
    icon?: ReactNode;
    shortcut?: string[]; // drawn as a KeyHint in place of meta
    run?: () => void; // an action. Without it the option goes to onSelect.
};

export type SearchGroup = {
    label: string;
    options: SearchOption[];
};

interface SearchPopupProps {
    className?: string;
    groups: SearchGroup[];
    // shown first and never filtered, for answers worked out from the query
    // itself (a ticket found by its key)
    leadingGroups?: SearchGroup[];
    onQueryChange?: (query: string) => void;
    placeholder?: string;
    onSelect?: (option: SearchOption) => void; // options without their own run
    closePopup?: () => void;
}

// The command palette. Type to filter, arrow keys to move, Enter to choose,
// Escape to close. A modal dialog, so focus is trapped and handed back.
const SearchPopup = ({
    className,
    groups,
    leadingGroups = [],
    placeholder,
    onSelect,
    closePopup,
    onQueryChange,
}: SearchPopupProps) => {
    const [query, setQuery] = useState<string>("");
    const [activeIndex, setActiveIndex] = useState<number>(0);

    const dialogRef = useRef<HTMLDialogElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const baseId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (!dialog.open) dialog.showModal();
        return () => dialog.close();
    }, []);

    // Drop options that don't match, then groups left with nothing in them
    const needle = query.trim().toLowerCase();
    const filteredGroups = [
        ...leadingGroups.filter((group) => group.options.length >= 1),
        ...groups
            .map((group) => ({
                ...group,
                options: group.options.filter((o) =>
                    `${o.label} ${o.meta ?? ""} ${o.keywords ?? ""}`
                        .toLowerCase()
                        .includes(needle)
                ),
            }))
            .filter((group) => group.options.length >= 1),
    ];

    // one flat list for the arrow keys to walk
    const flat = filteredGroups.flatMap((group) => group.options);
    const active = flat[Math.min(activeIndex, flat.length - 1)];
    const optionId = (option: SearchOption) =>
        `${baseId}-${flat.indexOf(option)}`;

    const choose = (option: SearchOption) => {
        if (closePopup) closePopup();

        if (option.run) option.run();
        else if (onSelect) onSelect(option);
    };

    const move = (step: number) => {
        if (flat.length === 0) return;

        const next = (flat.indexOf(active) + step + flat.length) % flat.length;
        setActiveIndex(next);

        // keep the highlighted row in view
        listRef.current
            ?.querySelector(`[id="${baseId}-${next}"]`)
            ?.scrollIntoView({ block: "nearest" });
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "ArrowDown") {
            event.preventDefault();
            move(1);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            move(-1);
        } else if (event.key === "Enter" && active) {
            event.preventDefault();
            choose(active);
        }
    };

    return (
        <dialog
            ref={dialogRef}
            aria-label="command palette"
            className={cn(
                "bg-float-bg border-float-border rounded-card shadow-dialog float-enter text-fg mx-auto mt-[14vh] mb-auto w-[calc(100vw-2rem)] max-w-130 overflow-hidden border p-0",
                className
            )}
            // Escape: stays mounted until the parent removes it
            onCancel={(e) => {
                e.preventDefault();
                if (closePopup) closePopup();
            }}
            // a press that lands on the dialog element itself is on the backdrop
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && closePopup) closePopup();
            }}
        >
            {/* Query line */}
            <div className="border-b-hairline flex items-center gap-2.5 border-b px-4">
                <SearchIcon size={16} className="text-fg-faint shrink-0" />
                <input
                    autoFocus
                    role="combobox"
                    aria-expanded="true"
                    aria-controls={`${baseId}-list`}
                    aria-activedescendant={
                        active ? optionId(active) : undefined
                    }
                    aria-label={placeholder ?? "search"}
                    placeholder={placeholder ?? "search or jump to"}
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setActiveIndex(0);
                        if (onQueryChange) onQueryChange(event.target.value);
                    }}
                    onKeyDown={handleKeyDown}
                    className="placeholder:text-fg-disabled text-fg text-body h-12 flex-1 bg-transparent outline-none"
                />
            </div>

            {/* Matches */}
            <div
                ref={listRef}
                id={`${baseId}-list`}
                role="listbox"
                className="flex max-h-88 flex-col overflow-y-auto p-1.5"
            >
                {filteredGroups.length === 0 ? (
                    <p className="text-fg-muted text-small px-2.5 py-6 lowercase">
                        nothing matches "{query.trim()}"
                    </p>
                ) : (
                    filteredGroups.map((group) => (
                        <div
                            key={group.label}
                            role="group"
                            aria-label={group.label}
                            className="flex flex-col"
                        >
                            <span className="text-fg-faint text-meta px-2.5 pt-2.5 pb-1 lowercase">
                                {group.label}
                            </span>
                            {group.options.map((o) => (
                                <SearchPopupItem
                                    key={o.value}
                                    id={optionId(o)}
                                    option={o}
                                    active={o === active}
                                    onClick={() => choose(o)}
                                    onHover={() =>
                                        setActiveIndex(flat.indexOf(o))
                                    }
                                />
                            ))}
                        </div>
                    ))
                )}
            </div>
        </dialog>
    );
};

export default SearchPopup;
