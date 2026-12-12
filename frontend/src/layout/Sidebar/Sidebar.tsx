import { cn } from "../../util/cn";
import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { PlusIcon } from "lucide-react";
import SidebarLink from "./components/SidebarLink";
import SidebarOrganisation from "./components/SidebarOrganisation";
import LinkButton from "../../components/Button/LinkButton";
import CountBadge from "../../components/CountBadge/CountBadge";
import { useSidebar } from "../../contexts/SidebarContext";
import { useOrganisation } from "../../contexts/OrganisationContext";
import {
    isNavLinkActive,
    NAV_LINKS,
    type NavCountKey,
} from "../../constants/navigation";

interface SidebarProps {
    className?: string;
    counts?: Partial<Record<NavCountKey, number>>; // badges, zero shows nothing
}

// The rail: which organisation, the one way to start, then a flat list of
// everywhere else. No groups, there are only six places to go.
const Sidebar = ({ className, counts }: SidebarProps) => {
    const location = useLocation();
    const { isMobileSidebarOpen, closeMobileSidebar } = useSidebar();
    // with no organisation there is nowhere for the links to lead
    const { activeOrganisation } = useOrganisation();

    // close mobile sidebar if location changes
    useEffect(() => {
        closeMobileSidebar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    return (
        <aside
            className={cn(
                "bg-surface-sunken border-r-hairline w-sidebar fixed top-0 left-0 z-(--z-popout) h-screen shrink-0 flex-col border-r lg:static lg:flex",
                isMobileSidebarOpen ? "flex" : "hidden",
                className
            )}
        >
            {/* Organisation switcher */}
            <SidebarOrganisation />

            {activeOrganisation && (
                <>
                    {/* Primary action, the whole product starts here */}
                    <div className="px-3 pt-3">
                        <LinkButton
                            variant="primary"
                            to="/new"
                            linkClassName="w-full"
                        >
                            {/* Nudged left so the label reads as centred, rather than
                                the icon and label reading as a centred pair */}
                            <PlusIcon size={15} className="-ml-1.5" />
                            new request
                        </LinkButton>
                    </div>

                    {/* Navigation */}
                    <nav
                        aria-label="main"
                        className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3"
                    >
                        {NAV_LINKS.map((link) => {
                            const count = link.countKey
                                ? (counts?.[link.countKey] ?? 0)
                                : 0;

                            return (
                                <SidebarLink
                                    key={link.to}
                                    text={link.label}
                                    icon={link.icon}
                                    to={link.to}
                                    open={isNavLinkActive(
                                        link,
                                        location.pathname
                                    )}
                                    trailing={
                                        count > 0 && (
                                            // the only counts in the rail are things
                                            // waiting on a human, so they are amber
                                            <CountBadge variant="attention">
                                                {count}
                                            </CountBadge>
                                        )
                                    }
                                />
                            );
                        })}
                    </nav>
                </>
            )}
        </aside>
    );
};

export default Sidebar;
