import { useEffect, useRef, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { FileTextIcon, UploadIcon, XIcon } from "lucide-react";
import Button from "../../../components/Button/Button";
import { ACCEPTED_EXTENSIONS, classifyInput } from "../composer";

interface TranscriptDropProps {
    value: string;
    title: string;
    fileName: string | null;
    onChange: (value: string) => void;
    onTitleChange: (title: string) => void;
    onFile: (file: File | undefined) => void;
    onRemoveFile: () => void;
    onKeyDown: (
        event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>
    ) => void;
}

// How much of a loaded file is shown back, enough to see it is the right one
const PREVIEW_LENGTH = 700;

// A transcript however it arrives: pasted, dropped as a file, picked from
// disk, or as a link. Dropping is handled by the whole page, this says a drop
// is welcome and shows what was read.
const TranscriptDrop = ({
    value,
    title,
    fileName,
    onChange,
    onTitleChange,
    onFile,
    onRemoveFile,
    onKeyDown,
}: TranscriptDropProps) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const fieldRef = useRef<HTMLTextAreaElement>(null);

    const isLink = classifyInput(value) === "url";

    // grow with the paste up to a comfortable height, then scroll inside
    useEffect(() => {
        const field = fieldRef.current;
        if (!field) return;
        field.style.height = "auto";
        field.style.height = `${Math.min(field.scrollHeight, 448)}px`;
    }, [value, fileName]);

    return (
        <div className="space-y-4">
            <input
                aria-label="title, optional"
                placeholder="give it a title, e.g. customer call, 24 november (optional)"
                value={title}
                maxLength={220}
                onChange={(event) => onTitleChange(event.target.value)}
                onKeyDown={onKeyDown}
                className="text-fg text-lead placeholder:text-fg-disabled border-hairline focus-visible:border-forest block w-full border-b bg-transparent pb-2.5 font-medium placeholder:font-normal focus-visible:outline-none"
            />

            {fileName ? (
                <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                        <span className="flex min-w-0 items-center gap-3">
                            <span className="bg-surface-sunken border-hairline text-fg-muted rounded-control flex size-9 shrink-0 items-center justify-center border">
                                <FileTextIcon size={16} strokeWidth={1.75} />
                            </span>
                            <span className="min-w-0">
                                <span
                                    className="text-fg text-body block truncate font-medium"
                                    title={fileName}
                                >
                                    {fileName}
                                </span>
                                <span className="text-fg-muted text-small block tabular-nums">
                                    {value.length.toLocaleString("en-GB")}{" "}
                                    characters read
                                </span>
                            </span>
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`remove ${fileName}`}
                            onClick={onRemoveFile}
                        >
                            <XIcon size={14} />
                            remove
                        </Button>
                    </div>
                    {/* the start of the file, so it can be checked at a glance */}
                    <p className="border-hairline text-fg-muted text-small max-h-44 overflow-hidden border-l-2 pl-3.5 whitespace-pre-line">
                        {value.slice(0, PREVIEW_LENGTH).trimEnd()}
                        {value.length > PREVIEW_LENGTH && "..."}
                    </p>
                </div>
            ) : (
                <>
                    <textarea
                        ref={fieldRef}
                        rows={6}
                        value={value}
                        autoFocus
                        aria-label="transcript"
                        placeholder="paste the transcript, the notes, or a link to them"
                        onChange={(event) => onChange(event.target.value)}
                        onKeyDown={onKeyDown}
                        className="text-fg text-body placeholder:text-fg-disabled sm:placeholder:text-lead block min-h-40 w-full resize-none bg-transparent leading-relaxed focus-visible:outline-none"
                    />
                    <div className="border-hairline-strong rounded-control flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 border border-dashed px-3.5 py-3">
                        <p className="text-fg-muted text-small flex items-center gap-2.5">
                            <UploadIcon
                                size={15}
                                strokeWidth={1.75}
                                className="text-fg-faint shrink-0"
                            />
                            <span>
                                or drop a file anywhere on this page
                                <span className="text-fg-faint">
                                    {" "}
                                    ({ACCEPTED_EXTENSIONS.join(", ")})
                                </span>
                            </span>
                        </p>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            choose a file
                        </Button>
                    </div>
                </>
            )}
            <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS.join(",")}
                className="hidden"
                tabIndex={-1}
                onChange={(event) => {
                    onFile(event.target.files?.[0]);
                    event.target.value = ""; // so the same file can be picked again
                }}
            />

            {/* Honest about links: saved, not read */}
            {isLink && (
                <p className="bg-surface-sunken border-hairline text-fg-muted text-small rounded-control border px-3.5 py-2.5">
                    that's a link. booth saves it with the request but can't
                    open links until a source is connected, so nothing will be
                    read from it yet. paste the text itself, or{" "}
                    <Link
                        to="/connections"
                        className="text-forest-text rounded-machine font-medium underline-offset-3 hover:underline"
                    >
                        connect a source
                    </Link>
                    .
                </p>
            )}
        </div>
    );
};

export default TranscriptDrop;
