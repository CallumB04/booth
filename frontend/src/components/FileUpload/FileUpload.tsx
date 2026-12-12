import { useRef, useState, type ChangeEvent } from "react";
import { cn } from "../../util/cn";
import { PaperclipIcon, PlusIcon, XIcon } from "lucide-react";
import InputLabel from "../Text/InputLabel";

interface FileUploadProps {
    className?: string; // div containing the file cards
    containerClassName?: string; // div containing label and file cards
    label?: string;
    max?: number;
    accept?: string;
    disabled?: boolean;
    onChange?: (files: File[]) => void;
}

// Attachment slots, e.g. screenshots added to a ticket
const FileUpload = ({
    className,
    containerClassName,
    label,
    max = 3,
    accept,
    disabled,
    onChange,
}: FileUploadProps) => {
    const [files, setFiles] = useState<File[]>([]);

    const pickerRef = useRef<HTMLInputElement>(null);

    const updateFiles = (newFiles: File[]) => {
        setFiles(newFiles);

        // send new files to parent component
        if (onChange) {
            onChange(newFiles);
        }
    };

    const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
        const picked = [...(event.target.files ?? [])];
        updateFiles([...files, ...picked].slice(0, max));

        // lets the same file be picked again after it's removed
        event.target.value = "";
    };

    return (
        <div className={cn("space-y-input-label", containerClassName)}>
            {label && <InputLabel text={label} />}
            <div className={cn("flex flex-wrap gap-3", className)}>
                {/* Uploaded files */}
                {files.map((file, index) => (
                    <div
                        key={file.name}
                        className="border-hairline bg-surface rounded-control flex size-24 flex-col justify-between border p-2.5"
                    >
                        <span className="flex items-start justify-between gap-2">
                            <PaperclipIcon
                                size={15}
                                className="text-fg-muted shrink-0"
                            />
                            <button
                                type="button"
                                onClick={() =>
                                    updateFiles(
                                        files.filter((_, at) => at !== index)
                                    )
                                }
                                aria-label={`remove ${file.name}`}
                                className="text-fg-faint hover:text-fg cursor-pointer transition-colors"
                            >
                                <XIcon size={14} />
                            </button>
                        </span>
                        <span className="text-fg-muted text-meta truncate lowercase">
                            {file.name}
                        </span>
                    </div>
                ))}
                {/* Add file card, opens the OS file dialog */}
                {files.length < max && (
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => pickerRef.current?.click()}
                        className="border-control-border text-fg-muted hover:border-control-border-hover hover:bg-surface-hover hover:text-fg rounded-control flex size-24 cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed transition-colors disabled:cursor-not-allowed"
                    >
                        <PlusIcon size={16} />
                        <span className="text-meta lowercase">add</span>
                    </button>
                )}
                {/* Hidden file picker, triggered by the card above */}
                <input
                    ref={pickerRef}
                    type="file"
                    accept={accept}
                    multiple
                    hidden
                    onChange={handlePick}
                />
            </div>
        </div>
    );
};

export default FileUpload;
