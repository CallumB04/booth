import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cn } from "../../../util/cn";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import Popout from "../../../components/Popout/Popout";
import Skeleton from "../../../components/Skeleton/Skeleton";
import useClickOutside from "../../../hooks/useClickOutside";
import { useOrganisation } from "../../../contexts/OrganisationContext";
import OrganisationDropdownIcon from "./OrganisationDropdownIcon";

interface SidebarOrganisationProps {
    className?: string;
}

const seats = (count: number) => `${count} ${count === 1 ? "seat" : "seats"}`;

// Org switcher pinned to the top of the rail. There is always an active
// organisation once the list has loaded - the context falls back to the first.
const SidebarOrganisation = ({ className }: SidebarOrganisationProps) => {
    const navigate = useNavigate();
    const {
        organisations,
        activeOrganisation,
        setActiveOrganisation,
        hasNoOrganisations,
    } = useOrganisation();

    const [isOpen, setIsOpen] = useState<boolean>(false);

    const containerRef = useRef<HTMLDivElement>(null);
    useClickOutside(containerRef, () => setIsOpen(false)); // close when click outside

    return (
        <div
            ref={containerRef}
            className={cn(
                "border-b-hairline h-topbar relative shrink-0 border-b p-2",
                className
            )}
        >
            <button
                type="button"
                disabled={!activeOrganisation}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={() => setIsOpen((prev) => !prev)}
                className="hover:bg-surface-hover rounded-control flex h-full w-full cursor-pointer items-center gap-2.5 px-1.5 text-left transition-colors duration-(--dur-instant) disabled:cursor-default disabled:hover:bg-transparent"
            >
                {activeOrganisation ? (
                    <>
                        <OrganisationDropdownIcon
                            name={activeOrganisation.name}
                        />
                        <span className="flex min-w-0 flex-1 flex-col leading-tight">
                            <span className="text-fg text-small truncate font-medium">
                                {activeOrganisation.name}
                            </span>
                            <span className="text-fg-faint text-meta truncate">
                                {seats(activeOrganisation.member_count)}
                            </span>
                        </span>
                        <ChevronsUpDownIcon
                            size={14}
                            className="text-fg-faint shrink-0"
                        />
                    </>
                ) : hasNoOrganisations ? (
                    <span className="text-fg-faint text-small px-1">
                        no organisation yet
                    </span>
                ) : (
                    // Holds the shape while the organisations are loading
                    <>
                        <Skeleton className="size-7 shrink-0" />
                        <Skeleton className="h-3 w-24" />
                    </>
                )}
            </button>

            {/* Organisation list */}
            {isOpen && (
                <Popout
                    xPos="right"
                    yPos="bottom"
                    title="organisations"
                    className="left-2 w-[calc(var(--sidebar-width)-16px)]"
                >
                    <div role="menu" className="flex flex-col p-1">
                        {organisations.map((o) => (
                            <button
                                key={o.id}
                                type="button"
                                role="menuitemradio"
                                aria-checked={o.id === activeOrganisation?.id}
                                onClick={() => {
                                    setActiveOrganisation(o);
                                    setIsOpen(false);
                                }}
                                className="text-fg hover:bg-surface-hover rounded-control text-small flex w-full cursor-pointer items-center gap-2.5 px-2 py-1.5 text-left transition-colors duration-(--dur-instant)"
                            >
                                <OrganisationDropdownIcon name={o.name} />
                                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                                    <span className="truncate">{o.name}</span>
                                    <span className="text-fg-faint text-meta truncate">
                                        {seats(o.member_count)}
                                    </span>
                                </span>
                                {o.id === activeOrganisation?.id && (
                                    <CheckIcon
                                        size={15}
                                        className="text-brand shrink-0"
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                    <div className="border-t-hairline border-t p-1">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                navigate("/welcome?new=1");
                            }}
                            className="text-fg-muted hover:bg-surface-hover hover:text-fg rounded-control text-small flex h-8 w-full cursor-pointer items-center gap-2.5 px-2 text-left transition-colors duration-(--dur-instant)"
                        >
                            <span className="flex size-7 shrink-0 items-center justify-center">
                                <PlusIcon size={15} />
                            </span>
                            create organisation
                        </button>
                    </div>
                </Popout>
            )}
        </div>
    );
};

export default SidebarOrganisation;
