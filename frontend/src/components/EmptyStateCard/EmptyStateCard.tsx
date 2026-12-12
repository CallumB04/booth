import { cn } from "../../util/cn";
import Card from "../Card/Card";
import Button from "../Button/Button";
import type { ReactNode } from "react";

type EmptyStateCardButton = {
    label: string;
    icon?: ReactNode;
    onClick: () => void;
};

interface EmptyStateCardProps {
    className?: string;
    icon: ReactNode;
    title: string;
    description: string;
    button?: EmptyStateCardButton;
}

// What a list shows when it has nothing in it: what belongs here and the one
// action that would put something here
const EmptyStateCard = ({
    className,
    icon,
    title,
    description,
    button,
}: EmptyStateCardProps) => {
    return (
        <Card
            variant="dashed"
            className={cn("w-full items-start gap-4 p-8", className)}
        >
            <div className="text-forest-text bg-mint rounded-control p-2.5">
                {icon}
            </div>
            <div className="space-y-1">
                <p className="text-fg text-lead font-medium lowercase">
                    {title}
                </p>
                <p className="text-fg-muted text-small max-w-[46ch] lowercase">
                    {description}
                </p>
            </div>
            {button && (
                <Button variant="primary" onClick={button.onClick}>
                    {button.icon && button.icon}
                    {button.label}
                </Button>
            )}
        </Card>
    );
};

export default EmptyStateCard;
