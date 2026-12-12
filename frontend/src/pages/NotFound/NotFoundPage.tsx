import LinkButton from "../../components/Button/LinkButton";
import Page from "../../components/Page/Page";
import usePageTitle from "../../hooks/usePageTitle";
import { useUser } from "../../contexts/UserContext";

const NotFoundPage = () => {
    usePageTitle("page not found / booth");

    const { user } = useUser();

    return (
        <div className="mt-topbar min-h-[calc(100vh-var(--topbar-height))]">
            <Page title="page not found" className="max-w-6xl">
                <p className="text-fg-muted text-body measure">
                    nothing lives at this address. it may have moved, or the
                    link may have been mistyped.
                </p>
                <LinkButton to={user ? "/requests" : "/"} variant="primary">
                    {user ? "back to requests" : "back to the home page"}
                </LinkButton>
            </Page>
        </div>
    );
};

export default NotFoundPage;
