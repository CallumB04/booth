import { useRef } from "react";
import Popout from "../../components/Popout/Popout";
import { LogOutIcon, SettingsIcon, UserIcon } from "lucide-react";
import useClickOutside from "../../hooks/useClickOutside";
import { cn } from "../../util/cn";
import LinkButton from "../../components/Button/LinkButton";
import Button from "../../components/Button/Button";
import { useUser } from "../../contexts/UserContext";
import { useNavigate } from "react-router-dom";

interface UserProfilePopoutProps {
    className?: string;
    closePopout: () => void;
}

const ROW = "w-full justify-start gap-2.5 px-2 font-normal";

const UserProfilePopout = ({
    className,
    closePopout,
}: UserProfilePopoutProps) => {
    const { signOut } = useUser();
    const navigate = useNavigate();

    const popoutRef = useRef<HTMLDivElement>(null);
    useClickOutside(popoutRef, closePopout); // close when click outside

    const handleSignOut = () => {
        signOut();
        closePopout();
        navigate("/");
    };

    return (
        <Popout
            xPos="left"
            yPos="bottom"
            contentClassName={cn("flex min-w-52 flex-col", className)}
            ref={popoutRef}
            title="account"
        >
            <div className="flex flex-col p-1">
                <LinkButton
                    variant="ghost"
                    size="sm"
                    to="/settings/profile"
                    onClick={closePopout}
                    linkClassName="w-full"
                    className={ROW}
                >
                    <UserIcon size={15} className="shrink-0" />
                    my profile
                </LinkButton>
                <LinkButton
                    variant="ghost"
                    size="sm"
                    to="/settings"
                    onClick={closePopout}
                    linkClassName="w-full"
                    className={ROW}
                >
                    <SettingsIcon size={15} className="shrink-0" />
                    settings
                </LinkButton>
            </div>
            <div className="border-t-hairline border-t p-1">
                <Button
                    variant="danger-ghost"
                    size="sm"
                    className={ROW}
                    onClick={handleSignOut}
                >
                    <LogOutIcon size={15} className="shrink-0" />
                    sign out
                </Button>
            </div>
        </Popout>
    );
};

export default UserProfilePopout;
