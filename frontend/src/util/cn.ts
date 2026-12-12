import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge only knows Tailwind's default scale names. Without these it
// reads `text-body` as a colour and drops it when a real colour follows, and
// does the same for the custom radius and shadow names.
const merge = extendTailwindMerge({
    extend: {
        theme: {
            text: [
                "meta",
                "small",
                "body",
                "lead",
                "h4",
                "h3",
                "h2",
                "h1",
                "display",
                "display-lg",
            ],
            radius: ["control", "card", "machine", "pill"],
            shadow: ["float", "dialog"],
        },
    },
});

type ClassValue = string | false | null | undefined;

// Joins class names and resolves Tailwind conflicts, last one wins
export const cn = (...classes: ClassValue[]) => merge(...classes);
