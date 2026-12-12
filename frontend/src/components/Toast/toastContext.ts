import { createContext } from "react";

export type ToastTone = "neutral" | "success" | "attention" | "danger";

export type ToastOptions = {
    title: string; // what happened
    description?: string; // what to do about it, if anything
    tone?: ToastTone;
    action?: { label: string; onClick: () => void }; // e.g. undo
    duration?: number; // ms on screen, 0 keeps it until dismissed
};

export type ToastContextValue = {
    toast: (options: ToastOptions) => string; // returns the toast's id
    dismiss: (id: string) => void;
};

export const ToastContext = createContext<ToastContextValue | undefined>(
    undefined
);
