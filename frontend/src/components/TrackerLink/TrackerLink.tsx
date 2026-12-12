import { ExternalLinkIcon } from "lucide-react";
import type { Ticket } from "../../api/tickets";
import { cn } from "../../util/cn";
import type { IconProvider } from "../ProviderIcon/ProviderIcon";
import { PROVIDER_LABELS } from "../ProviderIcon/providerLabels";

interface TrackerLinkProps {
    className?: string;
    ticket: Pick<Ticket, "external_key" | "external_url">;
    provider?: IconProvider; // where it was sent; "tracker" when unknown
}

// Where a sent ticket lives now, and what the tracker calls it: "in jira
// ACME-375", linking out. Labelled with the tool so it is never mistaken for
// booth's own key. Until the tracker answers it reads "link pending".
const TrackerLink = ({ className, ticket, provider }: TrackerLinkProps) => {
    const place = provider ? PROVIDER_LABELS[provider] : "its tracker";

    if (!ticket.external_url) {
        return (
            <span className={cn("text-fg-muted text-small", className)}>
                link pending
            </span>
        );
    }

    return (
        <a
            href={ticket.external_url}
            target="_blank"
            rel="noreferrer"
            aria-label={`open ${ticket.external_key ?? "it"} in ${place}`}
            title={`the key ${place} gave it`}
            className={cn(
                "text-forest-text text-small rounded-machine inline-flex min-h-6 min-w-0 items-baseline gap-1.5 underline-offset-3 hover:underline",
                className
            )}
        >
            <span className="shrink-0">in {place}</span>
            {ticket.external_key && (
                <span className="text-meta truncate font-mono tabular-nums">
                    {ticket.external_key}
                </span>
            )}
            <ExternalLinkIcon size={12} className="shrink-0 self-center" />
        </a>
    );
};

export default TrackerLink;
