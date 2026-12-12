import { describe, expect, it } from "vitest";
import { ApiError, isRetryable, toApiError, toUserMessage } from "./errors";

const axiosError = (status: number, data?: unknown) => ({
    message: `Request failed with status code ${status}`,
    response: { status, data },
});

describe("toApiError", () => {
    it("reads the status and the backend's error string", () => {
        const error = toApiError(
            axiosError(409, { error: "this ticket has no destination" })
        );
        expect(error).toBeInstanceOf(ApiError);
        expect(error.status).toBe(409);
        expect(error.message).toBe("this ticket has no destination");
    });

    it("keeps field messages from a 422", () => {
        const error = toApiError(
            axiosError(422, {
                error: "validation failed",
                fields: { title: "must be between 1 and 200 characters" },
            })
        );
        expect(error.fields).toEqual({
            title: "must be between 1 and 200 characters",
        });
    });

    it("uses status 0 when there was no response", () => {
        expect(toApiError(new Error("Network Error")).status).toBe(0);
        expect(toApiError(undefined).status).toBe(0);
    });

    it("passes an ApiError through untouched", () => {
        const original = new ApiError(403, "no");
        expect(toApiError(original)).toBe(original);
    });

    it("survives a body that is not the expected shape", () => {
        expect(toApiError(axiosError(500, "<html>")).message).toBe("");
        expect(toApiError(axiosError(500, null)).status).toBe(500);
    });
});

describe("toUserMessage", () => {
    it("explains a dropped connection", () => {
        expect(toUserMessage(new Error("Network Error"))).toMatch(/connection/);
    });

    it("explains an ended session on 401", () => {
        expect(toUserMessage(axiosError(401))).toMatch(/sign in again/);
    });

    it("explains a role restriction on 403", () => {
        expect(toUserMessage(axiosError(403))).toMatch(/owner or admin/);
    });

    it("explains something missing on 404", () => {
        expect(toUserMessage(axiosError(404))).toMatch(/no longer exists/);
    });

    it("uses the backend's own words on 409", () => {
        expect(
            toUserMessage(
                axiosError(409, { error: "this ticket has no destination" })
            )
        ).toBe("this ticket has no destination.");
    });

    it("falls back on 409 without a message", () => {
        expect(toUserMessage(axiosError(409))).toMatch(/current state/);
    });

    it("lists the fields on 422", () => {
        expect(
            toUserMessage(
                axiosError(422, {
                    error: "validation failed",
                    fields: { raw_input: "required" },
                })
            )
        ).toBe("raw input required.");
    });

    it("says nothing changed on a server error", () => {
        expect(toUserMessage(axiosError(503))).toMatch(/nothing was changed/);
    });
});

describe("isRetryable", () => {
    it("retries network and server failures only", () => {
        expect(isRetryable(new Error("Network Error"))).toBe(true);
        expect(isRetryable(axiosError(502))).toBe(true);
        expect(isRetryable(axiosError(404))).toBe(false);
        expect(isRetryable(axiosError(422))).toBe(false);
    });
});
