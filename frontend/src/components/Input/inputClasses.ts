// Shared look for every text-like control. Merge with cn() and override freely,
// it is a plain string so utilities win in the normal order.
export const INPUT_BASE =
    "h-9 w-full rounded-control border border-control-border bg-control-bg px-3 font-sans text-body text-fg transition-colors duration-(--dur-instant) placeholder:text-fg-disabled hover:border-control-border-hover focus-visible:border-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:border-control-disabled-border disabled:bg-control-disabled-bg disabled:text-fg-disabled disabled:hover:border-control-disabled-border";

// The same control at the compact height used in toolbars and table rows
export const INPUT_SMALL = "h-8 px-2.5 text-small";
