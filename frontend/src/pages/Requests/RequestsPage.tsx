import { useNavigate, useSearchParams } from "react-router-dom";
import { MessageSquareTextIcon, PlusIcon, SearchXIcon } from "lucide-react";
import LinkButton from "../../components/Button/LinkButton";
import EmptyStateCard from "../../components/EmptyStateCard/EmptyStateCard";
import ErrorState from "../../components/ErrorState/ErrorState";
import Navigator from "../../components/Navigator/Navigator";
import Page from "../../components/Page/Page";
import Panel from "../../components/Panel/Panel";
import SearchBar from "../../components/SearchBar/SearchBar";
import SkeletonRow from "../../components/Skeleton/SkeletonRow";
import { useMyRole } from "../../hooks/queries/useOrganisationAdmin";
import { useRequests } from "../../hooks/queries/useRequests";
import useSetupProgress from "../../hooks/queries/useSetupProgress";
import useDebouncedValue from "../../hooks/useDebouncedValue";
import usePageTitle from "../../hooks/usePageTitle";
import {
    REQUEST_TABS,
    REQUEST_TAB_LABELS,
    countByTab,
    inTab,
    isRequestTab,
    matchesSearch,
    type RequestTab,
} from "./requestTabs";
import RequestRow from "./components/RequestRow";
import SetupChecklist from "./components/SetupChecklist";

// Where everyone lands after signing in: every ask made to booth and where
// each has got to. Status is a row of tabs with counts, so the shape of the
// queue can be read without opening anything. The filters live in the
// address, so a filtered view can be bookmarked, shared and stepped back out
// of.
const RequestsPage = () => {
    usePageTitle("requests / booth");

    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const { canManage } = useMyRole();

    const scope = params.get("scope") === "mine" ? "mine" : "all";
    const search = params.get("q") ?? "";
    const rawStatus = params.get("status");
    const tab: RequestTab = isRequestTab(rawStatus) ? rawStatus : "all";

    const setParam = (key: string, value: string | undefined) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
    };

    // The search goes to the server once typing pauses, and is applied here
    // on every keystroke as well: instant, and right even against an API
    // that does not search yet.
    const serverSearch = useDebouncedValue(search.trim(), 300);
    const {
        data: requests,
        isPending,
        error,
        refetch,
        isRefetching,
    } = useRequests({
        mine: scope === "mine" || undefined,
        q: serverSearch || undefined,
    });

    // setting up is an owner's or admin's job, so only they see the checklist
    const setup = useSetupProgress(canManage);
    const showChecklist =
        setup.progress && !setup.progress.complete && !setup.dismissed;

    const found = (requests ?? []).filter((r) => matchesSearch(r, search));
    const counts = countByTab(found);
    const visible = found.filter((r) => inTab(r, tab));

    const isFiltered = !!search.trim() || tab !== "all" || scope === "mine";

    return (
        <Page
            title="requests"
            titleAction={
                // the checklist carries the primary action while it is showing
                <LinkButton
                    variant={showChecklist ? "secondary" : "primary"}
                    to="/new"
                >
                    <PlusIcon size={15} className="-ml-1" />
                    new request
                </LinkButton>
            }
            navigation={
                <Navigator
                    aria-label="requests by status"
                    className="scrollbar-none max-w-full overflow-x-auto"
                    options={REQUEST_TABS.map((t) => ({
                        label: REQUEST_TAB_LABELS[t],
                        // amber only where a person is being waited on
                        count:
                            requests && t !== "all" && t !== "discarded"
                                ? counts[t]
                                : undefined,
                        countVariant:
                            t === "needs_review" && counts[t] > 0
                                ? ("attention" as const)
                                : ("neutral" as const),
                        onClick: () =>
                            setParam("status", t === "all" ? undefined : t),
                    }))}
                    activeLabel={REQUEST_TAB_LABELS[tab]}
                />
            }
            actions={
                <>
                    <SearchBar
                        containerClassName="min-w-0 flex-1 sm:w-52 sm:flex-none"
                        placeholder="search requests"
                        value={search}
                        onChange={(value) => setParam("q", value || undefined)}
                    />
                    <Navigator
                        aria-label="whose requests"
                        options={[
                            {
                                label: "everyone's",
                                onClick: () => setParam("scope", undefined),
                            },
                            {
                                label: "mine",
                                onClick: () => setParam("scope", "mine"),
                            },
                        ]}
                        activeLabel={scope === "mine" ? "mine" : "everyone's"}
                    />
                </>
            }
        >
            {showChecklist && setup.progress && (
                <SetupChecklist progress={setup.progress} />
            )}

            {error && !requests ? (
                <ErrorState
                    title="couldn't load requests"
                    error={error}
                    onRetry={refetch}
                    retrying={isRefetching}
                />
            ) : isPending ? (
                <Panel>
                    <div role="status" aria-label="loading requests">
                        {Array.from({ length: 6 }, (_, index) => (
                            <SkeletonRow key={index} />
                        ))}
                    </div>
                </Panel>
            ) : visible.length > 0 ? (
                <Panel>
                    {visible.map((request) => (
                        <RequestRow key={request.id} request={request} />
                    ))}
                    {(requests?.length ?? 0) >= 200 && (
                        <p className="border-hairline bg-surface-sunken text-fg-muted text-small border-t px-4 py-3">
                            showing the 200 most recent. search to reach
                            anything older.
                        </p>
                    )}
                </Panel>
            ) : isFiltered ? (
                <EmptyStateCard
                    icon={<SearchXIcon size={20} strokeWidth={1.75} />}
                    title="nothing matches these filters"
                    description="no request fits what you've searched for and filtered by. clear the filters to see every request."
                    button={{
                        label: "clear filters",
                        onClick: () => setParams({}, { replace: true }),
                    }}
                />
            ) : (
                <EmptyStateCard
                    icon={
                        <MessageSquareTextIcon size={20} strokeWidth={1.75} />
                    }
                    title="no requests yet"
                    description="a request is anything someone asks for, in their own words. write the first one and booth keeps it here with the tickets drafted from it."
                    button={
                        showChecklist
                            ? undefined
                            : {
                                  label: "write a request",
                                  onClick: () => navigate("/new"),
                              }
                    }
                />
            )}
        </Page>
    );
};

export default RequestsPage;
