import { cn } from "../../util/cn";
import BoothMark from "../BoothMark/BoothMark";

interface AppLogoProps {
    className?: string;
    markSize?: number;
}

// The mark in brand green beside the wordmark, which takes the text colour of
// whatever surface it sits on
const AppLogo = ({ className, markSize = 22 }: AppLogoProps) => {
    return (
        <span className={cn("text-fg flex items-center gap-2", className)}>
            <BoothMark size={markSize} className="text-brand shrink-0" />
            <span
                className="text-lead leading-none font-semibold tracking-tight"
                style={{ fontVariationSettings: '"wdth" 90' }}
            >
                booth
            </span>
        </span>
    );
};

export default AppLogo;
