import {
    useEffect,
    useRef,
    useState,
    type DragEvent,
    type KeyboardEvent,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckIcon, UploadIcon } from "lucide-react";
import {
    ALL_REQUEST_MODES,
    MAX_REQUEST_INPUT_LENGTH,
    type RequestMode,
} from "../../api/requests";
import { toUserMessage } from "../../api/errors";
import Button from "../../components/Button/Button";
import ClickableText from "../../components/Text/ClickableText";
import KeyHint from "../../components/KeyHint/KeyHint";
import Page from "../../components/Page/Page";
import useToast from "../../components/Toast/useToast";
import { useCreateRequest } from "../../hooks/queries/useRequests";
import usePageTitle from "../../hooks/usePageTitle";
import { cn } from "../../util/cn";
import {
    ACCEPTED_EXTENSIONS,
    DRAFT_STORAGE_KEY,
    EMPTY_COMPOSER,
    canSubmit,
    composerReducer,
    isAcceptedFile,
    nearLimit,
    parseStoredDraft,
    submitProblem,
    suggestMode,
    toCreateBody,
    wordCountLabel,
    type ComposerAction,
    type ComposerState,
} from "./composer";
import AskField from "./components/AskField";
import ModeSwitch from "./components/ModeSwitch";
import TranscriptDrop from "./components/TranscriptDrop";
import WhatHappensNext from "./components/WhatHappensNext";

const SUBMIT_LABELS: Record<RequestMode, string> = {
    quick: "send to booth",
    chat: "start the chat",
    transcript: "send transcript",
};

const OPENERS: Record<"quick" | "chat", string> = {
    quick: "what do you need? say it the way you'd say it in slack.",
    chat: "start with whatever you have, even if it's half a thought.",
};

const PROMPTS: Record<"quick" | "chat", string[]> = {
    quick: [
        "who it's for, and what they're trying to do",
        "what happens now, and what should happen instead",
        "anything that makes it urgent: a date, a customer, a number",
    ],
    chat: [
        "what set this off: a complaint, a call, something you noticed",
        "what you already know, and what you're unsure about",
        "you can add more on the next screen, nothing has to be finished",
    ],
};

const isMode = (value: string | null): value is RequestMode =>
    !!value && (ALL_REQUEST_MODES as string[]).includes(value);

const readStoredDraft = (): ComposerState | null => {
    try {
        return parseStoredDraft(localStorage.getItem(DRAFT_STORAGE_KEY));
    } catch {
        return null;
    }
};

// Keeps the draft as it is written. False when the browser would not store
// it, in which case it lasts for this visit only and the page says so.
const storeDraft = (draft: ComposerState): boolean => {
    try {
        if (draft.text || draft.title) {
            localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
        } else {
            localStorage.removeItem(DRAFT_STORAGE_KEY);
        }
        return true;
    } catch {
        return false;
    }
};

const hasFiles = (event: DragEvent<HTMLElement>) =>
    Array.from(event.dataTransfer.types).includes("Files");

// The front door for someone who does not write tickets: one sheet of paper,
// three ways to use it, one button. The mode is a switch, not a page: what was
// typed carries across, and booth never refuses an ask for being in the wrong
// one. A half-written ask survives a reload, and the page says so.
const NewRequestPage = () => {
    usePageTitle("new request / booth");

    const navigate = useNavigate();
    const { toast, dismiss } = useToast();
    const [params, setParams] = useSearchParams();
    const createRequest = useCreateRequest();

    const [state, setState] = useState<ComposerState>(
        () => readStoredDraft() ?? EMPTY_COMPOSER
    );
    const [stored, setStored] = useState<boolean>(true);
    const [fileNote, setFileNote] = useState<string>("");
    const [dragging, setDragging] = useState<boolean>(false);
    const dragDepth = useRef<number>(0);

    // the address decides the mode when it names one, the saved draft otherwise
    const urlMode = params.get("mode");
    const mode: RequestMode = isMode(urlMode) ? urlMode : state.mode;
    const composer: ComposerState = { ...state, mode };

    const apply = (action: ComposerAction) => {
        const next = composerReducer(composer, action);
        setState(next);
        setStored(storeDraft(next));
    };

    const setMode = (next: RequestMode) => {
        apply({ type: "setMode", mode: next });
        setParams({ mode: next }, { replace: true });
    };

    // a draft restored from an earlier visit is worth a word, once
    const restored = useRef<boolean>(!!state.text);
    const restoredToast = useRef<string | null>(null);
    useEffect(() => {
        if (!restored.current) return;
        restored.current = false;
        restoredToast.current = toast({
            title: "picked up where you left off",
            description: "this draft was saved on this device.",
        });
    }, [toast]);

    // Reads a dropped or chosen file as text. Anything booth cannot read is
    // explained, never silently ignored.
    const loadFile = async (file: File | undefined) => {
        if (!file) return;
        if (!isAcceptedFile(file.name)) {
            setFileNote(
                `booth can't read "${file.name}" yet. it reads text files (${ACCEPTED_EXTENSIONS.join(", ")}): export the notes as text, or paste them in.`
            );
            return;
        }
        try {
            const content = await file.text();
            setFileNote("");
            apply({ type: "loadFile", name: file.name, content });
        } catch {
            setFileNote(
                `"${file.name}" couldn't be read. try again, or paste its contents in.`
            );
        }
    };

    // The whole page takes a drop, so there is no small target to aim for
    const dragHandlers = {
        onDragEnter: (event: DragEvent<HTMLElement>) => {
            if (!hasFiles(event)) return;
            dragDepth.current += 1;
            setDragging(true);
        },
        onDragLeave: (event: DragEvent<HTMLElement>) => {
            if (!hasFiles(event)) return;
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (dragDepth.current === 0) setDragging(false);
        },
        onDragOver: (event: DragEvent<HTMLElement>) => {
            if (hasFiles(event)) event.preventDefault();
        },
        onDrop: (event: DragEvent<HTMLElement>) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            loadFile(event.dataTransfer.files[0]);
        },
    };

    const submit = async () => {
        if (!canSubmit(composer) || createRequest.isPending) return;
        try {
            const request = await createRequest.mutateAsync(
                toCreateBody(composer)
            );
            apply({ type: "reset" });
            if (restoredToast.current) dismiss(restoredToast.current);
            navigate(`/requests/${request.id}`);
        } catch (error) {
            toast({
                title: "your request wasn't saved",
                description: `what you wrote is still here. ${toUserMessage(error)}`,
                tone: "danger",
            });
        }
    };

    const clearDraft = () => {
        const previous = composer;
        apply({ type: "reset" });
        setFileNote("");
        toast({
            title: "draft cleared",
            duration: 6000,
            action: {
                label: "undo",
                onClick: () => {
                    setState(previous);
                    setStored(storeDraft(previous));
                },
            },
        });
    };

    const handleKeyDown = (
        event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>
    ) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
        }
    };

    const problem = submitProblem(composer);
    const suggestion = suggestMode(state.text, !!state.fileName, mode);
    const hasDraft = !!state.text || !!state.title;

    return (
        <Page title="new request" className="max-w-270">
            <div
                className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_17rem]"
                {...dragHandlers}
            >
                {/* The writing column */}
                <div className="min-w-0 space-y-4">
                    <ModeSwitch mode={mode} onChange={setMode} />

                    <section
                        aria-label="your request"
                        className={cn(
                            "bg-surface rounded-card relative border transition-colors duration-(--dur-instant)",
                            dragging
                                ? "border-forest border-dashed"
                                : "border-hairline focus-within:border-hairline-strong"
                        )}
                    >
                        <div className="max-w-[68ch] p-5 sm:p-7">
                            {mode === "transcript" ? (
                                <TranscriptDrop
                                    value={state.text}
                                    title={state.title}
                                    fileName={state.fileName}
                                    onChange={(text) =>
                                        apply({ type: "setText", text })
                                    }
                                    onTitleChange={(title) =>
                                        apply({ type: "setTitle", title })
                                    }
                                    onFile={loadFile}
                                    onRemoveFile={() =>
                                        apply({ type: "removeFile" })
                                    }
                                    onKeyDown={handleKeyDown}
                                />
                            ) : (
                                <AskField
                                    key={mode}
                                    value={state.text}
                                    label={
                                        mode === "chat"
                                            ? "your first message"
                                            : "your request"
                                    }
                                    opener={OPENERS[mode]}
                                    prompts={PROMPTS[mode]}
                                    onChange={(text) =>
                                        apply({ type: "setText", text })
                                    }
                                    onKeyDown={handleKeyDown}
                                />
                            )}
                        </div>

                        {/* A nudge, never a refusal: it sends fine from here too */}
                        {suggestion === "transcript" && (
                            <div className="border-hairline flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t px-5 py-3 sm:px-7">
                                <p className="text-fg-muted text-small">
                                    {state.fileName
                                        ? `"${state.fileName}" looks like a transcript.`
                                        : "this is long enough to be a transcript."}{" "}
                                    transcript mode tells booth to look for more
                                    than one ask in it.
                                </p>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setMode("transcript")}
                                >
                                    switch to transcript
                                </Button>
                            </div>
                        )}

                        {/* Where the draft stands, and the one decision */}
                        <div className="border-hairline bg-surface-sunken/60 rounded-b-card flex flex-col gap-x-6 gap-y-3 border-t px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                            <p
                                aria-live="polite"
                                className="text-fg-muted text-small flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1"
                            >
                                {hasDraft ? (
                                    <>
                                        <CheckIcon
                                            size={14}
                                            strokeWidth={2}
                                            className={cn(
                                                "shrink-0",
                                                stored
                                                    ? "text-brand"
                                                    : "text-fg-faint"
                                            )}
                                        />
                                        <span>
                                            {stored
                                                ? "draft saved on this device"
                                                : "draft kept for this visit only"}
                                            {state.text &&
                                                `, ${
                                                    nearLimit(state.text)
                                                        ? `${state.text.length.toLocaleString("en-GB")} of ${MAX_REQUEST_INPUT_LENGTH.toLocaleString("en-GB")} characters`
                                                        : wordCountLabel(
                                                              state.text
                                                          )
                                                }`}
                                        </span>
                                        <ClickableText
                                            className="text-fg-muted font-normal"
                                            onClick={clearDraft}
                                        >
                                            clear
                                        </ClickableText>
                                    </>
                                ) : (
                                    <span className="text-fg-faint">
                                        nothing is sent to engineering from this
                                        screen.
                                    </span>
                                )}
                            </p>
                            <div className="flex shrink-0 items-center gap-3">
                                <span className="text-fg-faint text-meta hidden items-center gap-1.5 md:flex">
                                    <KeyHint keys={["mod", "enter"]} />
                                    to send
                                </span>
                                <Button
                                    variant="primary"
                                    className="h-10 w-full px-4 sm:h-9 sm:w-max"
                                    disabled={!canSubmit(composer)}
                                    loading={createRequest.isPending}
                                    onClick={submit}
                                >
                                    {SUBMIT_LABELS[mode]}
                                </Button>
                            </div>
                        </div>

                        {/* Shown while a file is held over the page */}
                        {dragging && (
                            <div className="bg-mint/90 text-forest-text rounded-card pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                                <UploadIcon size={22} strokeWidth={1.75} />
                                <p className="text-lead font-medium">
                                    drop it to read it in
                                </p>
                                <p className="text-small">
                                    text files: {ACCEPTED_EXTENSIONS.join(", ")}
                                </p>
                            </div>
                        )}
                    </section>

                    {fileNote && (
                        <p
                            role="alert"
                            className="text-attention-text text-small measure"
                        >
                            {fileNote}
                        </p>
                    )}
                    {problem === "too long" && (
                        <p
                            role="alert"
                            className="text-attention-text text-small measure"
                        >
                            this is {state.text.length.toLocaleString("en-GB")}{" "}
                            characters and booth takes up to{" "}
                            {MAX_REQUEST_INPUT_LENGTH.toLocaleString("en-GB")}{" "}
                            in one request. trim it, or split it into two.
                        </p>
                    )}
                    {problem === "title too long" && (
                        <p
                            role="alert"
                            className="text-attention-text text-small"
                        >
                            the title can be up to 200 characters.
                        </p>
                    )}
                </div>

                <WhatHappensNext mode={mode} />
            </div>
        </Page>
    );
};

export default NewRequestPage;
