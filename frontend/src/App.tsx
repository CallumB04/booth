import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import HomePage from "./pages/Home/HomePage";
import NotFoundPage from "./pages/NotFound/NotFoundPage";
import AppLayout from "./layout/AppLayout/AppLayout";
import MarketingLayout from "./layout/MarketingLayout/MarketingLayout";
import PopupRenderer from "./layout/PopupRenderer/PopupRenderer";
import { RequireUser } from "./contexts/UserContext";
import { RequireOrganisation } from "./contexts/OrganisationContext";
import RequestsPage from "./pages/Requests/RequestsPage";
import RequestDetailPage from "./pages/RequestDetail/RequestDetailPage";
import NewRequestPage from "./pages/NewRequest/NewRequestPage";
import InboxPage from "./pages/Inbox/InboxPage";
import SentPage from "./pages/Sent/SentPage";
import KnowledgePage from "./pages/Knowledge/KnowledgePage";
import ConnectionsPage from "./pages/Connections/ConnectionsPage";
import SettingsPage from "./pages/Settings/SettingsPage";
import CreateOrganisationPage from "./pages/Welcome/CreateOrganisationPage";
import AcceptInvitePage from "./pages/Invite/AcceptInvitePage";

// The component gallery is a development tool. The condition is a build-time
// constant, so in production the import is dropped and the chunk never ships.
const DesignPage = import.meta.env.DEV
    ? lazy(() => import("./pages/Design/DesignPage"))
    : null;

function App() {
    return (
        <BrowserRouter>
            {/* Renders popup at top position of stack (if not empty) */}
            <PopupRenderer />

            <Routes>
                {/* Public pages - top navbar and footer */}
                <Route element={<MarketingLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* An invite link has to work signed out, so it stands alone */}
                <Route path="/invite/:token" element={<AcceptInvitePage />} />

                {/* Application pages - sidebar and topbar shell */}
                <Route element={<AppLayout />}>
                    {DesignPage && (
                        <Route
                            path="/design"
                            element={
                                <Suspense fallback={null}>
                                    <DesignPage />
                                </Suspense>
                            }
                        />
                    )}

                    {/* Protected routes, must be logged in */}
                    <Route element={<RequireUser />}>
                        {/* The one page that makes sense with no organisation */}
                        <Route
                            path="/welcome"
                            element={<CreateOrganisationPage />}
                        />

                        {/* Everything else happens inside an organisation */}
                        <Route element={<RequireOrganisation />}>
                            {/* The loop: ask, review, sent */}
                            <Route
                                path="/requests"
                                element={<RequestsPage />}
                            />
                            <Route
                                path="/requests/:requestId"
                                element={<RequestDetailPage />}
                            />
                            <Route path="/new" element={<NewRequestPage />} />
                            <Route path="/inbox" element={<InboxPage />} />
                            <Route path="/sent" element={<SentPage />} />

                            {/* Set up once */}
                            <Route
                                path="/knowledge"
                                element={
                                    <Navigate to="/knowledge/terms" replace />
                                }
                            />
                            <Route
                                path="/knowledge/:kind"
                                element={<KnowledgePage />}
                            />
                            <Route
                                path="/connections"
                                element={<ConnectionsPage />}
                            />
                            <Route
                                path="/settings"
                                element={
                                    <Navigate
                                        to="/settings/organisation"
                                        replace
                                    />
                                }
                            />
                            <Route
                                path="/settings/:section"
                                element={<SettingsPage />}
                            />

                            {/* Old addresses, kept so bookmarks land somewhere */}
                            <Route
                                path="/dashboard"
                                element={<Navigate to="/requests" replace />}
                            />
                            <Route
                                path="/tickets"
                                element={<Navigate to="/requests" replace />}
                            />
                            <Route
                                path="/my-queue"
                                element={<Navigate to="/requests" replace />}
                            />
                            <Route
                                path="/insights"
                                element={<Navigate to="/requests" replace />}
                            />
                            <Route
                                path="/request"
                                element={<Navigate to="/new" replace />}
                            />
                            <Route
                                path="/teams"
                                element={
                                    <Navigate to="/knowledge/people" replace />
                                }
                            />
                            <Route
                                path="/profile"
                                element={
                                    <Navigate to="/settings/profile" replace />
                                }
                            />
                        </Route>
                    </Route>
                </Route>
            </Routes>
        </BrowserRouter>
    );
}

export default App;
