import { supabase } from "./client";
import {
    AVATAR_BUCKET,
    AVATAR_MAX_BYTES,
    AVATAR_SIZE,
    avatarObjectPath,
    avatarPath,
    centreSquare,
} from "../util/avatars";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;

// Reads a picture and redraws it as a small square: the largest centred
// square, scaled to AVATAR_SIZE. webp where the browser can write it, png
// otherwise. Throws a message fit to show when the file can't be read.
export const squareAvatar = async (file: File): Promise<Blob> => {
    let bitmap: ImageBitmap;
    try {
        bitmap = await createImageBitmap(file);
    } catch {
        throw new Error(
            "that file couldn't be read as a picture. try another one."
        );
    }

    const { sx, sy, side } = centreSquare(bitmap.width, bitmap.height);
    const size = Math.min(AVATAR_SIZE, side);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) {
        bitmap.close();
        throw new Error("your browser couldn't prepare the picture.");
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.86)
    );
    if (!blob) throw new Error("your browser couldn't prepare the picture.");
    if (blob.size > AVATAR_MAX_BYTES) {
        throw new Error("that picture is still over 2 mb once made smaller.");
    }
    return blob;
};

// Uploads a prepared picture to the person's folder and returns its public URL
export const uploadAvatar = async (
    userId: string,
    blob: Blob
): Promise<{ path: string; url: string }> => {
    const type = blob.type || "image/png";
    const path = avatarPath(userId, type);
    const { error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, blob, {
            contentType: type,
            cacheControl: "31536000", // every upload has its own name
            upsert: false,
        });
    if (error) {
        throw new Error(`the picture couldn't be uploaded. ${error.message}`);
    }
    const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
    return { path, url: data.publicUrl };
};

// Deletes the object behind a picture link, if it is one of this person's
// in the avatars bucket. Anything else is left alone.
export const removeAvatarObject = async (
    userId: string,
    url: string
): Promise<void> => {
    const path = avatarObjectPath(url, userId, supabaseUrl);
    if (!path) return;
    const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    if (error) throw new Error(error.message);
};

export const removeAvatarPath = async (path: string): Promise<void> => {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
};
