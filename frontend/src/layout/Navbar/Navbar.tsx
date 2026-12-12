import { cn } from "../../util/cn";
import { Link } from "react-router-dom";
import Button from "../../components/Button/Button";
import LinkButton from "../../components/Button/LinkButton";
import AppLogo from "../../components/AppLogo/AppLogo";
import { useUser } from "../../contexts/UserContext";
import { usePopup } from "../../contexts/PopupContext";
import SignupLoginPopup from "../Popups/SignupLoginPopup";

interface NavbarProps {
    className?: string;
}

const links = [
    { label: "product", href: "#product" },
    { label: "ai", href: "#ai" },
    { label: "integrations", href: "#integrations" },
];

// Public navbar, only mounted by the marketing layout
const Navbar = ({ className }: NavbarProps) => {
    const { sessionLoading, user } = useUser();
    const { pushPopup, popPopup } = usePopup();

    return (
        <nav
            className={cn(
                "border-b-hairline bg-paper/85 h-topbar fixed top-0 left-0 z-(--z-popout) flex w-full items-center border-b px-5 backdrop-blur sm:px-8",
                className
            )}
        >
            <span className="mx-auto flex w-full max-w-6xl items-center justify-between gap-8">
                {/* Logo / Brand text */}
                <Link
                    to="/"
                    aria-label="booth, home"
                    className="rounded-control"
                    onClick={() => window.scrollTo({ top: 0 })}
                >
                    <AppLogo />
                </Link>

                {/* Middle nav links */}
                <div className="hidden flex-1 gap-7 md:flex">
                    {links.map((item) => (
                        <a
                            key={item.href}
                            href={item.href}
                            className="text-fg-muted hover:text-fg text-small rounded-machine transition-colors duration-(--dur-instant)"
                        >
                            {item.label}
                        </a>
                    ))}
                </div>

                {/* Navbar options */}
                {sessionLoading ? (
                    <></>
                ) : user ? (
                    <LinkButton to="/requests" variant="primary" size="sm">
                        open booth
                    </LinkButton>
                ) : (
                    <span className="flex gap-2">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="hidden md:flex"
                            onClick={() =>
                                pushPopup(
                                    <SignupLoginPopup
                                        closePopup={popPopup}
                                        initialState="login"
                                    />
                                )
                            }
                        >
                            log in
                        </Button>
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                                pushPopup(
                                    <SignupLoginPopup
                                        closePopup={popPopup}
                                        initialState="signup"
                                    />
                                )
                            }
                        >
                            sign up
                        </Button>
                    </span>
                )}
            </span>
        </nav>
    );
};

export default Navbar;
