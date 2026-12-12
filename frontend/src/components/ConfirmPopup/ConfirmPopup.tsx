import { useState, type ReactNode } from "react";
import Popup from "../Popup/Popup";
import PopupButtonsContainer from "../Popup/PopupButtonsContainer";
import Button from "../Button/Button";

interface ConfirmPopupProps {
    title: string; // the question, e.g. "discard this request?"
    description?: string; // what will happen, and whether it can be undone
    children?: ReactNode;
    confirmLabel?: string; // name the action, e.g. "discard request"
    cancelLabel?: string;
    danger?: boolean; // the action destroys something
    onConfirm: () => void | Promise<void>; // the popup waits for a promise
    closePopup: () => void;
}

// Asks before anything that cannot be undone. The confirm button names the
// action. Cancel is focused first, so Enter never destroys anything by habit.
const ConfirmPopup = ({
    title,
    description,
    children,
    confirmLabel = "confirm",
    cancelLabel = "cancel",
    danger,
    onConfirm,
    closePopup,
}: ConfirmPopupProps) => {
    const [working, setWorking] = useState<boolean>(false);

    const handleConfirm = async () => {
        setWorking(true);
        try {
            await onConfirm();
            closePopup();
        } catch {
            // the caller reports the failure, the popup stays open to retry
            setWorking(false);
        }
    };

    return (
        <Popup
            className="w-110"
            title={title}
            description={description}
            preventClose={working}
            closePopup={closePopup}
        >
            {children}
            <PopupButtonsContainer className="sm:justify-end">
                <Button
                    variant="secondary"
                    className="w-full sm:w-max"
                    disabled={working}
                    autoFocus
                    onClick={closePopup}
                >
                    {cancelLabel}
                </Button>
                <Button
                    variant={danger ? "danger" : "primary"}
                    className="w-full sm:w-max"
                    loading={working}
                    onClick={handleConfirm}
                >
                    {confirmLabel}
                </Button>
            </PopupButtonsContainer>
        </Popup>
    );
};

export default ConfirmPopup;
