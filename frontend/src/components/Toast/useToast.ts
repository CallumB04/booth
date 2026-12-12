import { useContext } from "react";
import { ToastContext } from "./toastContext";

// const { toast, dismiss } = useToast();
// toast({ title: "couldn't save", description: "try again", tone: "danger" });
const useToast = () => {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error("useToast must be used within a ToastProvider");
    }
    return context;
};

export default useToast;
