// A context file exports its provider and its hook together on purpose
/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchOrganisations, type Organisation } from "../api";
import { qk } from "../api/queryKeys";
import { useUser } from "./UserContext";
import AppShellSkeleton from "../layout/AppShellSkeleton/AppShellSkeleton";
import ErrorState from "../components/ErrorState/ErrorState";
import Page from "../components/Page/Page";
import { readPendingInvite } from "../util/pendingInvite";

const STORAGE_KEY = "booth:activeOrganisationId";

const readStoredId = (): string | undefined => {
    try {
        return localStorage.getItem(STORAGE_KEY) ?? undefined;
    } catch {
        return undefined;
    }
};

type OrganisationContextType = {
    organisations: Organisation[];
    organisationsLoading: boolean; // the first load, nothing to show yet
    organisationsError: Error | null;
    hasNoOrganisations: boolean; // loaded, and the user belongs to none
    activeOrganisation: Organisation | undefined;
    setActiveOrganisation: (org: Organisation | undefined) => void;
    refetchOrganisations: () => void;
};

const OrganisationContext = createContext<OrganisationContextType | undefined>(
    undefined
);

export const useOrganisation = () => {
    const context = useContext(OrganisationContext);

    if (!context) {
        throw new Error(
            "useOrganisation must be used within an OrganisationProvider"
        );
    }

    return context;
};

export const OrganisationProvider = ({ children }: { children: ReactNode }) => {
    const { user, sessionLoading } = useUser();

    // Load organisations, shared by every consumer through this context
    const {
        data: organisations,
        isPending,
        error,
        refetch,
    } = useQuery({
        queryKey: qk.organisations(user?.id), // refetch when user changes
        queryFn: fetchOrganisations,
        enabled: !!user?.id, // only fetch if logged in
    });

    // Only the picked id is stored - the organisation itself is derived, so a
    // stale pick (or no pick at all) falls back to the first one in the list
    // rather than leaving the app with no active organisation. The pick is
    // kept across reloads.
    const [selectedId, setSelectedId] = useState<string | undefined>(
        readStoredId
    );

    const activeOrganisation =
        organisations?.find((o) => o.id === selectedId) ?? organisations?.[0];

    const setActiveOrganisation = (org: Organisation | undefined) => {
        setSelectedId(org?.id);
        try {
            if (org) localStorage.setItem(STORAGE_KEY, org.id);
            else localStorage.removeItem(STORAGE_KEY);
        } catch {
            // storage unavailable, the pick lasts for this visit only
        }
    };

    return (
        <OrganisationContext.Provider
            value={{
                organisations: organisations ?? [],
                organisationsLoading:
                    sessionLoading || (!!user && isPending && !error),
                organisationsError: organisations ? null : error,
                hasNoOrganisations:
                    !!organisations && organisations.length === 0,
                activeOrganisation,
                setActiveOrganisation,
                refetchOrganisations: refetch,
            }}
        >
            {children}
        </OrganisationContext.Provider>
    );
};

// Wraps every page that needs an organisation to make sense. Sits inside
// RequireUser. Someone with no organisation is sent to make one, unless they
// arrived holding an invite, in which case that comes first.
export const RequireOrganisation = () => {
    const {
        organisationsLoading,
        organisationsError,
        hasNoOrganisations,
        activeOrganisation,
        refetchOrganisations,
    } = useOrganisation();

    const pendingInvite = readPendingInvite();
    if (pendingInvite) {
        return <Navigate to={`/invite/${pendingInvite}`} replace />;
    }

    if (organisationsLoading) return <AppShellSkeleton />;

    if (organisationsError) {
        return (
            <Page title="booth">
                <ErrorState
                    title="couldn't load your organisations"
                    error={organisationsError}
                    onRetry={refetchOrganisations}
                />
            </Page>
        );
    }

    if (hasNoOrganisations || !activeOrganisation) {
        return <Navigate to="/welcome" replace />;
    }

    return <Outlet />;
};
