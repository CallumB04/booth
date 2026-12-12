import { Navigate, useNavigate, useParams } from "react-router-dom";
import Page from "../../components/Page/Page";
import SideNav from "../../components/SideNav/SideNav";
import usePageTitle from "../../hooks/usePageTitle";
import AgentSection from "./sections/AgentSection";
import MembersSection from "./sections/MembersSection";
import OrganisationSection from "./sections/OrganisationSection";
import ProfileSection from "./sections/ProfileSection";

const SECTIONS = ["organisation", "members", "agent", "profile"] as const;
type SettingsSection = (typeof SECTIONS)[number];

const isSection = (value: string | undefined): value is SettingsSection =>
    !!value && (SECTIONS as readonly string[]).includes(value);

// Who is in the organisation, how cautious booth should be, and your own
// details. Each section is its own address.
const SettingsPage = () => {
    usePageTitle("settings / booth");

    const navigate = useNavigate();
    const { section } = useParams();

    if (!isSection(section)) {
        return <Navigate to="/settings/organisation" replace />;
    }

    return (
        <Page title="settings">
            <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[180px_1fr]">
                <SideNav
                    aria-label="settings sections"
                    options={SECTIONS.map((s) => ({
                        label: s,
                        onClick: () => navigate(`/settings/${s}`),
                    }))}
                    activeLabel={section}
                />

                <div className="max-w-2xl min-w-0">
                    {section === "organisation" && <OrganisationSection />}
                    {section === "members" && <MembersSection />}
                    {section === "agent" && <AgentSection />}
                    {section === "profile" && <ProfileSection />}
                </div>
            </div>
        </Page>
    );
};

export default SettingsPage;
