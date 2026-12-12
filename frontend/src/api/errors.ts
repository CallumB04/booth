// Every failed call to the API is turned into one of these, so pages never
// have to know what axios or the network threw.
export class ApiError extends Error {
    status: number; // HTTP status, 0 when the server could not be reached
    fields?: Record<string, string>; // per-field messages on a 422

    constructor(
        status: number,
        message: string,
        fields?: Record<string, string>
    ) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.fields = fields;
    }
}

type AxiosLike = {
    response?: {
        status?: number;
        data?: { error?: unknown; fields?: unknown } | null;
    };
    message?: string;
};

const isRecord = (value: unknown): value is Record<string, string> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

// Normalises whatever was thrown. The backend answers errors with
// {"error": string} and, on a 422, {"fields": {name: message}} as well.
export const toApiError = (err: unknown): ApiError => {
    if (err instanceof ApiError) return err;

    const candidate = (err ?? {}) as AxiosLike;
    const response = candidate.response;
    if (response && typeof response.status === "number") {
        const data = response.data;
        const message =
            data && typeof data.error === "string" ? data.error : "";
        const fields = data && isRecord(data.fields) ? data.fields : undefined;
        return new ApiError(response.status, message, fields);
    }

    // no response at all: offline, refused, DNS, CORS
    return new ApiError(0, candidate.message ?? "");
};

// One sentence a person can act on: what happened, then what to do.
export const toUserMessage = (err: unknown): string => {
    const error = toApiError(err);

    if (error.status === 0) {
        return "booth couldn't be reached. check your connection and try again.";
    }
    if (error.status === 401) {
        return "your session has ended. sign in again to carry on.";
    }
    if (error.status === 403) {
        return "your role doesn't allow this. ask an owner or admin.";
    }
    if (error.status === 404) {
        return "this no longer exists, or you don't have access to it.";
    }
    if (error.status === 409) {
        // conflicts are written for people by the backend, e.g.
        // "this ticket has no destination"
        return error.message
            ? `${error.message}.`
            : "this can't be done in its current state. refresh and try again.";
    }
    if (error.status === 422) {
        const fields = Object.entries(error.fields ?? {});
        if (fields.length === 0) {
            return "some of what was entered isn't valid. check it and try again.";
        }
        return fields
            .map(([name, message]) => `${name.replaceAll("_", " ")} ${message}`)
            .join(". ")
            .concat(".");
    }
    if (error.status >= 500) {
        return "something went wrong on booth's side. nothing was changed, try again in a moment.";
    }
    return error.message
        ? `${error.message}.`
        : "the request failed. try again.";
};

// Server errors and dropped connections are worth a second go, anything the
// server understood and refused is not.
export const isRetryable = (err: unknown): boolean => {
    const { status } = toApiError(err);
    return status === 0 || status >= 500;
};
