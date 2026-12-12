import { useEffect, useState } from "react";
import { Outlet, useMatch, useNavigate } from "react-router-dom";
import { cn } from "../../util/cn";
import Sidebar from "../Sidebar/Sidebar";
import Topbar from "../Topbar/Topbar";
import SearchPopup from "../../components/SearchPopup/SearchPopup";
import { buildCommandGroups, ticketKeyGroup } from "../../constants/commands";
import { useOrganisation } from "../../contexts/OrganisationContext";
import { useMyRole } from "../../hooks/queries/useOrganisationAdmin";
import useNavCounts from "../../hooks/queries/useNavCounts";
import { useTicketByKey, useTickets } from "../../hooks/queries/useTickets";
import useDebouncedValue from "../../hooks/useDebouncedValue";
import { asTicketKey } from "../../util/tickets";
import { inboxTabFilter, matchesInboxTab } from "../../constants/status";
import { useRequest, useRequests } from "../../hooks/queries/useRequests";
import { requestSnippet } from "../../constants/status";
import { useTheme } from "../../contexts/ThemeContext";
import { useUser } from "../../contexts/UserContext";
import useKeyboardShortcut from "../../hooks/useKeyboardShortcut";

interface AppLayoutProps {
    className?: string;
}

// Shell for every signed-in page: fixed rail on the left, topbar and scroll area
// on the right. The marketing pages render outside this and keep the Navbar.
const AppLayout = ({ className }: AppLayoutProps) => {
    const navigate = useNavigate();
    const { toggleTheme } = useTheme();
    const { user, signOut } = useUser();

    const [searchOpen, setSearchOpen] = useState<boolean>(false);
    const [paletteQuery, setPaletteQuery] = useState<string>("");

    // a key typed into the palette ("acm-142") is looked up on the server, so
    // any ticket can be jumped to, not only the ones listed
    const typedKey = asTicketKey(useDebouncedValue(paletteQuery, 150));
    const { data: keyedTicket } = useTicketByKey(searchOpen ? typedKey : null);

    // lets global pieces (the toast region) know the rail is on screen
    useEffect(() => {
        document.documentElement.dataset.shell = "app";
        return () => {
            delete document.documentElement.dataset.shell;
        };
    }, []);

    const { activeOrganisation } = useOrganisation();
    const { canManage } = useMyRole();
    const counts = useNavCounts();
    // the same query the requests page makes, so this costs nothing extra
    const { data: recentRequests } = useRequests();
    // and the query behind the inbox badge
    const { data: reviewQueue } = useTickets(inboxTabFilter("needs_review"));

    // On a request's page the trail ends in the request itself, not an id.
    // This is the page's own query, so it is answered from the same cache.
    const requestMatch = useMatch("/requests/:requestId");
    const { data: openRequest } = useRequest(requestMatch?.params.requestId);
    const leaf = requestMatch
        ? openRequest
            ? (openRequest.title ?? requestSnippet(openRequest.raw_input, 56))
            : "request"
        : undefined;

    useKeyboardShortcut(["mod", "k"], () => setSearchOpen(true));
    useKeyboardShortcut(["c"], () => navigate("/new"), {
        enabled: !!user && !!activeOrganisation,
    });

    const groups = buildCommandGroups({
        navigate,
        toggleTheme,
        signOut: () => {
            signOut();
            navigate("/");
        },
        hasOrganisation: !!activeOrganisation,
        canManage,
        recentRequests: recentRequests ?? [],
        waitingTickets: (reviewQueue ?? []).filter((t) =>
            matchesInboxTab(t, "needs_review")
        ),
    });

    return (
        <div
            className={cn(
                "bg-paper flex h-screen w-full overflow-hidden",
                className
            )}
        >
            <Sidebar counts={counts} />
            <div className="flex min-w-0 flex-1 flex-col">
                <Topbar leaf={leaf} openSearch={() => setSearchOpen(true)} />
                <main className="flex flex-1 flex-col overflow-y-auto">
                    <Outlet />
                </main>
            </div>
            {searchOpen && (
                <SearchPopup
                    groups={groups}
                    leadingGroups={
                        // only while the query still names that ticket
                        keyedTicket &&
                        asTicketKey(paletteQuery) === keyedTicket.key
                            ? ticketKeyGroup(keyedTicket)
                            : []
                    }
                    onQueryChange={setPaletteQuery}
                    onSelect={(option) => navigate(option.value)}
                    closePopup={() => {
                        setSearchOpen(false);
                        setPaletteQuery("");
                    }}
                />
            )}
        </div>
    );
};

export default AppLayout;
