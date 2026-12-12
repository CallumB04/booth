import { Outlet } from "react-router-dom";
import { cn } from "../../util/cn";
import Navbar from "../Navbar/Navbar";
import Footer from "../Footer/Footer";

interface MarketingLayoutProps {
    className?: string;
}

// Shell for the public pages, the only place the top Navbar and Footer appear
const MarketingLayout = ({ className }: MarketingLayoutProps) => {
    return (
        <div className={cn("bg-paper min-h-screen", className)}>
            <Navbar />
            <Outlet />
            <Footer />
        </div>
    );
};

export default MarketingLayout;
