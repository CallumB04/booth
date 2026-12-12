import type { ReactNode } from "react";
import {
    BookOpenIcon,
    CornerDownRightIcon,
    InboxIcon,
    LogOutIcon,
    PlugIcon,
    PlusIcon,
    SendIcon,
    SunMoonIcon,
    TicketIcon,
    UserPlusIcon,
} from "lucide-react";
import type { Request } from "../api/requests";
import type { Ticket } from "../api/tickets";
import type {
    SearchGroup,
    SearchOption,
} from "../components/SearchPopup/SearchPopup";
import { NAV_LINKS } from "./navigation";
import { requestSnippet, statusLabel } from "./status";

const ICON = { size: 15, strokeWidth: 1.75 };

type CommandContext = {
    navigate: (to: string) => void;
    toggleTheme: () => void;
    signOut: () => void;
    hasOrganisation: boolean; // most commands need one to act in
    canManage: boolean; // owners and admins
    recentRequests: Request[]; // newest first
    waitingTickets: Ticket[]; // the inbox's needs review queue
};

const RECENT_LIMIT = 8;

const action = (
    label: string,
    value: string,
    icon: ReactNode,
    run: () => void,
    shortcut?: string[]
): SearchOption => ({ label, value: `action:${value}`, icon, run, shortcut });

// The ticket a typed key points at, as the palette's first answer
export const ticketKeyGroup = (ticket: Ticket | undefined): SearchGroup[] =>
    ticket
        ? [
              {
                  label: "go to ticket",
                  options: [
                      {
                          label: ticket.title,
                          value: `/requests/${ticket.request_id}#ticket-${ticket.id}`,
                          icon: <TicketIcon {...ICON} />,
                          meta: ticket.key,
                          metaMono: true,
                      },
                  ],
              },
          ]
        : [];

// Everything the command palette offers: things to do, places to go, tickets
// waiting on a decision, and the requests most recently made. Built here rather than in the
// layout so there is one list to read and add to.
export const buildCommandGroups = ({
    navigate,
    toggleTheme,
    signOut,
    hasOrganisation,
    canManage,
    recentRequests,
    waitingTickets,
}: CommandContext): SearchGroup[] => {
    const inOrganisation: SearchOption[] = hasOrganisation
        ? [
              action(
                  "new request",
                  "new-request",
                  <PlusIcon {...ICON} />,
                  () => navigate("/new"),
                  ["c"]
              ),
              action("review the inbox", "inbox", <InboxIcon {...ICON} />, () =>
                  navigate("/inbox")
              ),
              action("see what was sent", "sent", <SendIcon {...ICON} />, () =>
                  navigate("/sent")
              ),
              action(
                  "teach booth something",
                  "teach",
                  <BookOpenIcon {...ICON} />,
                  () => navigate("/knowledge/terms?new=1")
              ),
              ...(canManage
                  ? [
                        action(
                            "connect a tool",
                            "connect",
                            <PlugIcon {...ICON} />,
                            () => navigate("/connections")
                        ),
                        action(
                            "invite a teammate",
                            "invite",
                            <UserPlusIcon {...ICON} />,
                            () => navigate("/settings/members")
                        ),
                    ]
                  : []),
          ]
        : [];

    const groups: SearchGroup[] = [
        {
            label: "actions",
            options: [
                ...inOrganisation,
                action(
                    "switch theme",
                    "theme",
                    <SunMoonIcon {...ICON} />,
                    toggleTheme
                ),
                action(
                    "sign out",
                    "sign-out",
                    <LogOutIcon {...ICON} />,
                    signOut
                ),
            ],
        },
    ];

    if (!hasOrganisation) return groups;

    groups.push({
        label: "go to",
        options: NAV_LINKS.map((link) => ({
            label: link.label,
            value: link.to,
            icon: link.icon,
        })),
    });

    // found by title or by key, so "acm-142" typed from memory works. Keys of
    // tickets that aren't listed here are looked up by the layout.
    if (waitingTickets.length > 0) {
        groups.push({
            label: "waiting for review",
            options: waitingTickets.slice(0, RECENT_LIMIT).map((ticket) => ({
                label: ticket.title,
                value: `/requests/${ticket.request_id}#ticket-${ticket.id}`,
                icon: <InboxIcon {...ICON} />,
                meta: ticket.key,
                metaMono: true,
            })),
        });
    }

    if (recentRequests.length > 0) {
        groups.push({
            label: "recent requests",
            options: recentRequests.slice(0, RECENT_LIMIT).map((request) => ({
                label: request.title ?? requestSnippet(request.raw_input, 60),
                value: `/requests/${request.id}`,
                icon: <CornerDownRightIcon {...ICON} />,
                meta: statusLabel(request.status),
            })),
        });
    }

    return groups;
};
