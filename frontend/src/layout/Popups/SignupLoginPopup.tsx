import { useMemo, useState } from "react";
import Popup from "../../components/Popup/Popup";
import PopupButtonsContainer from "../../components/Popup/PopupButtonsContainer";
import Button from "../../components/Button/Button";
import Input from "../../components/Input/Input";
import ClickableText from "../../components/Text/ClickableText";
import { signIn, signUp } from "../../supabase/users";
import { AuthApiError, AuthWeakPasswordError } from "@supabase/supabase-js";
import { useNavigate } from "react-router-dom";
import useToast from "../../components/Toast/useToast";

type PopupState = "signup" | "login";

interface SignupLoginPopupProps {
    closePopup: () => void;
    initialState: PopupState;
}

const SignupLoginPopup = ({
    closePopup,
    initialState,
}: SignupLoginPopupProps) => {
    const navigate = useNavigate();
    const { toast } = useToast();

    const [state, setState] = useState<PopupState>(initialState);

    // true while a sign in or sign up request is in flight
    const [submitting, setSubmitting] = useState<boolean>(false);

    // Input values
    const [emailInputValue, setEmailInputValue] = useState<string>("");
    const [passwordInputValue, setPasswordInputValue] = useState<string>("");

    // Log in -> invalid credentials
    // Sign up -> weak password, invalid email, etc
    const [errorText, setErrorText] = useState<string>("");

    // TODO: add realistic validity checks for both inputs
    const isValidEmail: boolean = useMemo(() => {
        return emailInputValue.includes("@");
    }, [emailInputValue]);

    const isValidPassword: boolean = useMemo(() => {
        return passwordInputValue.length >= 8;
    }, [passwordInputValue]);

    // Form submit handlers
    // Signed in: close the popup and go straight into the app
    const enterApp = () => {
        closePopup();
        navigate("/requests");
    };

    const handleLogin = async () => {
        try {
            const resp = await signIn(emailInputValue, passwordInputValue);
            if (resp.session) {
                enterApp();
            }
        } catch {
            setErrorText(
                "that email and password don't match an account. check both and try again."
            );
        }
    };

    const handleSignup = async () => {
        try {
            const resp = await signUp(emailInputValue, passwordInputValue);
            if (resp.session) {
                enterApp();
            }
        } catch (error) {
            console.error(error);
            if (error instanceof AuthWeakPasswordError) {
                setErrorText(
                    "that password is too weak. use at least 8 characters with a letter and a number."
                );
            } else if (error instanceof AuthApiError) {
                if (error.message.includes("already registered")) {
                    setErrorText(
                        "an account with that email already exists. log in instead."
                    );
                } else if (error.message.includes("invalid format")) {
                    setErrorText("that doesn't look like an email address.");
                } else {
                    setErrorText(
                        "couldn't create the account. check your connection and try again."
                    );
                }
            } else {
                setErrorText(
                    "couldn't create the account. check your connection and try again."
                );
            }
        }
    };

    return (
        <Popup
            title={state === "signup" ? "create an account" : "welcome back"}
            description={
                state === "signup"
                    ? "free for the first 10 users, no card needed"
                    : "log in to your booth account"
            }
            closePopup={closePopup}
        >
            {/* Form, so Enter in either field submits */}
            <form
                className="flex flex-col gap-5"
                onSubmit={async (event) => {
                    event.preventDefault();
                    if (!isValidEmail || !isValidPassword || submitting) return;

                    setSubmitting(true);
                    await (state === "signup" ? handleSignup() : handleLogin());
                    setSubmitting(false);
                }}
            >
                <div className="space-y-3">
                    {/* Email and Password Inputs */}
                    <Input
                        className="w-96 max-w-full"
                        label="email"
                        type="email"
                        autoComplete="email"
                        autoFocus
                        onChange={(val) => setEmailInputValue(val)}
                    />
                    <Input
                        className="w-96 max-w-full"
                        label="password"
                        type="password"
                        autoComplete={
                            state === "signup"
                                ? "new-password"
                                : "current-password"
                        }
                        onChange={(val) => setPasswordInputValue(val)}
                    />
                    {/* Error text (if visible) */}
                    {errorText && (
                        <p
                            role="alert"
                            className="text-danger-text text-small max-w-96 wrap-break-word"
                        >
                            {errorText}
                        </p>
                    )}
                    {/* Forgot Password text */}
                    {state === "login" && (
                        <span className="flex justify-end">
                            <ClickableText
                                onClick={() =>
                                    toast({
                                        title: "password reset isn't available yet",
                                        description:
                                            "for now, sign up again with a different email.",
                                        tone: "attention",
                                    })
                                }
                            >
                                forgot password?
                            </ClickableText>
                        </span>
                    )}
                </div>
                <PopupButtonsContainer>
                    <Button
                        variant="primary"
                        type="submit"
                        className="w-full"
                        disabled={!isValidEmail || !isValidPassword}
                        loading={submitting}
                    >
                        {state === "signup" ? "sign up" : "log in"}
                    </Button>
                </PopupButtonsContainer>
            </form>
            {/* Switch between signup / login text */}
            <span className="text-small flex gap-1.5">
                <p className="text-fg-muted">
                    {state === "signup"
                        ? "already have an account?"
                        : "new to booth?"}
                </p>
                <ClickableText
                    onClick={() => {
                        // an error from one form means nothing on the other
                        setErrorText("");
                        setState((prev) =>
                            prev === "login" ? "signup" : "login"
                        );
                    }}
                >
                    {state === "signup" ? "log in" : "sign up"}
                </ClickableText>
            </span>
        </Popup>
    );
};

export default SignupLoginPopup;
