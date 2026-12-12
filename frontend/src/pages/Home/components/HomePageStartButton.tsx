import { cn } from "../../../util/cn";
import Button, { type ButtonVariant } from "../../../components/Button/Button";
import LinkButton from "../../../components/Button/LinkButton";
import { useUser } from "../../../contexts/UserContext";
import { usePopup } from "../../../contexts/PopupContext";
import SignupLoginPopup from "../../../layout/Popups/SignupLoginPopup";
import { HOME_BUTTON_SIZE } from "./homeButton";

interface HomePageStartButtonProps {
    className?: string;
    variant?: ButtonVariant;
}

// The page's one primary action. Signed out it opens sign-up, signed in it
// goes straight to the app.
const HomePageStartButton = ({
    className,
    variant = "primary",
}: HomePageStartButtonProps) => {
    const { user } = useUser();
    const { pushPopup, popPopup } = usePopup();

    if (user) {
        return (
            <LinkButton
                to="/requests"
                variant={variant}
                linkClassName={className}
                className={HOME_BUTTON_SIZE}
            >
                open booth
            </LinkButton>
        );
    }

    return (
        <Button
            variant={variant}
            className={cn(HOME_BUTTON_SIZE, className)}
            onClick={() =>
                pushPopup(
                    <SignupLoginPopup
                        closePopup={popPopup}
                        initialState="signup"
                    />
                )
            }
        >
            start for free
        </Button>
    );
};

export default HomePageStartButton;
