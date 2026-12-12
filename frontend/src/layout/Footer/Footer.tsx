import { cn } from "../../util/cn";
import AppLogo from "../../components/AppLogo/AppLogo";

interface FooterProps {
    className?: string;
}

const links = ["privacy", "terms", "contact"];

// Only rendered on the public pages, the app shell has no footer
const Footer = ({ className }: FooterProps) => {
    return (
        <footer
            className={cn(
                "border-t-hairline bg-surface-sunken border-t",
                className
            )}
        >
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-end md:justify-between">
                <div className="flex flex-col gap-3">
                    <AppLogo />
                    <p className="text-fg-muted text-small max-w-xs">
                        translating non-technical requests into technical
                        solutions, for teams of every skill level.
                    </p>
                    <p className="text-fg-faint text-meta mt-2">© 2026 booth</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    {links.map((link) => (
                        <a
                            key={link}
                            href="#"
                            className="text-fg-muted hover:text-fg text-small rounded-machine transition-colors duration-(--dur-instant)"
                        >
                            {link}
                        </a>
                    ))}
                </div>
            </div>
        </footer>
    );
};

export default Footer;
