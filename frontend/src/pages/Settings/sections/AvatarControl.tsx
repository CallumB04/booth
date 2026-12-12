import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ImageUpIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { updateUserProfile, type UserProfile } from "../../../api/profiles";
import { toUserMessage } from "../../../api/errors";
import Button from "../../../components/Button/Button";
import ProgressBar from "../../../components/ProgressBar/ProgressBar";
import UserAvatar from "../../../components/UserAvatar/UserAvatar";
import useToast from "../../../components/Toast/useToast";
import { useUser } from "../../../contexts/UserContext";
import {
    removeAvatarObject,
    removeAvatarPath,
    squareAvatar,
    uploadAvatar,
} from "../../../supabase/avatars";
import { AVATAR_ACCEPT, avatarFileProblem } from "../../../util/avatars";
import { cn } from "../../../util/cn";

interface AvatarControlProps {
    profile: UserProfile;
}

// What is happening, in order. Storage doesn't report upload progress, so
// the bar moves by step rather than pretending to know the bytes.
type Step = "idle" | "preparing" | "uploading" | "saving" | "removing";

const STEP_LABELS: Record<Exclude<Step, "idle">, string> = {
    preparing: "making it square",
    uploading: "uploading",
    saving: "saving to your profile",
    removing: "removing your picture",
};

const STEP_ORDER: Step[] = ["preparing", "uploading", "saving"];

const errorText = (error: unknown) =>
    error instanceof Error && !("isAxiosError" in error)
        ? error.message
        : toUserMessage(error);

// Your picture, or your initials without one. A picture is cropped to a
// square and made small in the browser, uploaded to your own folder in
// storage, and only then put on your profile. The old file is deleted once
// the new one is in place.
const AvatarControl = ({ profile }: AvatarControlProps) => {
    const { refetchUserProfile } = useUser();
    const queryClient = useQueryClient();
    const { toast } = useToast();
    const pickerRef = useRef<HTMLInputElement>(null);

    const [step, setStep] = useState<Step>("idle");
    const [problem, setProblem] = useState<string>("");
    const [dragging, setDragging] = useState<boolean>(false);

    const busy = step !== "idle";
    const hasPicture = !!profile.avatar_url;

    // the topbar, member lists and request lists all draw this person
    const refreshEverywhere = async () => {
        await refetchUserProfile();
        queryClient.invalidateQueries({ queryKey: ["members"] });
        queryClient.invalidateQueries({ queryKey: ["teams"] });
        queryClient.invalidateQueries({ queryKey: ["requests"] });
        queryClient.invalidateQueries({ queryKey: ["request"] });
    };

    const upload = async (file: File) => {
        if (busy) return;
        const fileProblem = avatarFileProblem(file);
        setProblem(fileProblem);
        if (fileProblem) return;

        let uploadedPath: string | null = null;
        try {
            setStep("preparing");
            const square = await squareAvatar(file);

            setStep("uploading");
            const uploaded = await uploadAvatar(profile.id, square);
            uploadedPath = uploaded.path;

            setStep("saving");
            await updateUserProfile({ avatar_url: uploaded.url });
            uploadedPath = null; // it is on the profile now, keep it

            // the previous picture is no longer used anywhere
            if (profile.avatar_url) {
                await removeAvatarObject(profile.id, profile.avatar_url).catch(
                    () => undefined
                );
            }
            await refreshEverywhere();
            toast({ title: "picture updated", tone: "success" });
        } catch (error) {
            setProblem(`your picture wasn't changed. ${errorText(error)}`);
            // don't leave an upload behind that nothing points at
            if (uploadedPath) {
                await removeAvatarPath(uploadedPath).catch(() => undefined);
            }
        } finally {
            setStep("idle");
        }
    };

    const remove = async () => {
        if (busy || !hasPicture) return;
        setProblem("");
        setStep("removing");
        try {
            await updateUserProfile({ avatar_url: null });
            await removeAvatarObject(profile.id, profile.avatar_url).catch(
                () => undefined
            );
            await refreshEverywhere();
            toast({ title: "picture removed", tone: "success" });
        } catch (error) {
            setProblem(`your picture wasn't removed. ${errorText(error)}`);
        } finally {
            setStep("idle");
        }
    };

    const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // lets the same file be picked again
        event.target.value = "";
        if (file) void upload(file);
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setDragging(false);
        const files = [...event.dataTransfer.files];
        if (files.length === 0) return;
        if (files.length > 1) {
            setProblem("drop one picture at a time.");
            return;
        }
        void upload(files[0]);
    };

    const stepIndex = STEP_ORDER.indexOf(step);

    return (
        <div className="space-y-2">
            <span className="text-fg text-small font-medium">picture</span>
            <div
                onDragEnter={(event) => {
                    event.preventDefault();
                    if (!busy) setDragging(true);
                }}
                onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = busy ? "none" : "copy";
                }}
                onDragLeave={(event) => {
                    // only when the pointer leaves the zone, not a child of it
                    if (
                        !event.currentTarget.contains(
                            event.relatedTarget as Node
                        )
                    ) {
                        setDragging(false);
                    }
                }}
                onDrop={handleDrop}
                className={cn(
                    "rounded-card flex flex-col gap-4 border border-dashed p-4 transition-colors duration-(--dur-instant) sm:flex-row sm:items-center",
                    dragging
                        ? "border-forest-text bg-mint"
                        : "border-control-border"
                )}
            >
                <UserAvatar profile={profile} size="xl" />
                <div className="min-w-0 flex-1 space-y-2.5">
                    <p className="text-fg-muted text-small">
                        {dragging
                            ? "drop it to use it as your picture."
                            : hasPicture
                              ? "teammates see this next to what you ask for and approve."
                              : "without a picture, teammates see your initials. drop one here, or choose a file."}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            loading={stepIndex >= 0}
                            onClick={() => pickerRef.current?.click()}
                        >
                            <ImageUpIcon size={14} />
                            {hasPicture
                                ? "upload a new picture"
                                : "upload a picture"}
                        </Button>
                        {hasPicture && (
                            <Button
                                variant="danger-ghost"
                                size="sm"
                                disabled={busy}
                                loading={step === "removing"}
                                onClick={remove}
                            >
                                remove picture
                            </Button>
                        )}
                    </div>
                    <p className="text-fg-faint text-meta">
                        png, jpg or webp. it's cropped to a square and made
                        small before it's uploaded.
                    </p>
                </div>
                <input
                    ref={pickerRef}
                    type="file"
                    accept={AVATAR_ACCEPT}
                    hidden
                    onChange={handlePick}
                />
            </div>

            <div aria-live="polite" className="min-h-0">
                {busy && step !== "removing" && (
                    <ProgressBar
                        currentValue={stepIndex + 1}
                        targetValue={STEP_ORDER.length}
                        currentLabel={STEP_LABELS[step]}
                        targetLabel={`${stepIndex + 1} of ${STEP_ORDER.length}`}
                    />
                )}
                {step === "removing" && (
                    <p className="text-fg-muted text-small">
                        {STEP_LABELS.removing}
                    </p>
                )}
            </div>
            {problem && (
                <p role="alert" className="text-danger-text text-small">
                    {problem}
                </p>
            )}
        </div>
    );
};

export default AvatarControl;
