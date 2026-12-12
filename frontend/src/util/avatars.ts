// Profile pictures live in the "avatars" storage bucket, one folder per
// person: avatars/{userId}/avatar-{timestamp}.{ext}. These are the rules the
// bucket and the API enforce, checked here first so a refusal can be
// explained before anything is sent.

export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // the bucket's limit
export const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const AVATAR_ACCEPT = AVATAR_TYPES.join(",");
export const AVATAR_SIZE = 256; // pixels, square, after cropping

const EXTENSIONS: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
};

// Why a picked file can't be used, or "" when it can. The size checked is
// the original's: it is made smaller before upload, but a huge file is
// usually a mistake and slow to read.
export const avatarFileProblem = (
    file: Pick<File, "type" | "size">
): string => {
    if (!AVATAR_TYPES.includes(file.type)) {
        return "that isn't a picture booth can use. choose a png, jpg or webp file.";
    }
    if (file.size > AVATAR_MAX_BYTES * 5) {
        return "that picture is too large. choose one under 10 mb.";
    }
    return "";
};

export const avatarExtension = (type: string): string =>
    EXTENSIONS[type] ?? "png";

// Where a new picture of this person goes, e.g. "{userId}/avatar-1765500000000.webp"
export const avatarPath = (userId: string, type: string, now = Date.now()) =>
    `${userId}/avatar-${now}.${avatarExtension(type)}`;

// The object path of a picture in this project's avatars bucket, from its
// public URL, if it is one of this person's. Anything else (an old link to
// somewhere else, another person's folder) is not ours to delete: null.
export const avatarObjectPath = (
    url: string,
    userId: string,
    supabaseUrl: string
): string | null => {
    const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${AVATAR_BUCKET}/`;
    if (!url.startsWith(prefix)) return null;
    const path = decodeURIComponent(url.slice(prefix.length).split(/[?#]/)[0]);
    const [folder, name, ...rest] = path.split("/");
    if (folder !== userId || !name || rest.length > 0) return null;
    return path;
};

// The largest centred square of a width x height image, as a source rectangle
export const centreSquare = (width: number, height: number) => {
    const side = Math.min(width, height);
    return {
        sx: Math.round((width - side) / 2),
        sy: Math.round((height - side) / 2),
        side,
    };
};
