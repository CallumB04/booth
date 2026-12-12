import { describe, expect, it } from "vitest";
import {
    AVATAR_MAX_BYTES,
    avatarFileProblem,
    avatarObjectPath,
    avatarPath,
    centreSquare,
} from "./avatars";

const ME = "00000000-0000-4000-8000-000000000001";
const BASE = "http://127.0.0.1:58321";

describe("avatarFileProblem", () => {
    it("accepts png, jpg and webp", () => {
        expect(avatarFileProblem({ type: "image/png", size: 1000 })).toBe("");
        expect(avatarFileProblem({ type: "image/jpeg", size: 1000 })).toBe("");
        expect(avatarFileProblem({ type: "image/webp", size: 1000 })).toBe("");
    });

    it("explains other types and huge files", () => {
        expect(avatarFileProblem({ type: "image/gif", size: 10 })).toMatch(
            /png, jpg or webp/
        );
        expect(
            avatarFileProblem({ type: "application/pdf", size: 10 })
        ).not.toBe("");
        expect(
            avatarFileProblem({ type: "image/png", size: AVATAR_MAX_BYTES * 6 })
        ).toMatch(/too large/);
    });
});

describe("avatar paths", () => {
    it("puts a new picture in the person's own folder", () => {
        expect(avatarPath(ME, "image/webp", 42)).toBe(`${ME}/avatar-42.webp`);
        expect(avatarPath(ME, "image/jpeg", 42)).toBe(`${ME}/avatar-42.jpg`);
    });

    it("finds the object behind one of the person's own picture links", () => {
        const url = `${BASE}/storage/v1/object/public/avatars/${ME}/avatar-42.webp`;
        expect(avatarObjectPath(url, ME, BASE + "/")).toBe(
            `${ME}/avatar-42.webp`
        );
    });

    it("leaves anything else alone", () => {
        expect(
            avatarObjectPath("https://i.pravatar.cc/160?img=12", ME, BASE)
        ).toBeNull();
        expect(
            avatarObjectPath(
                `${BASE}/storage/v1/object/public/avatars/someone-else/a.png`,
                ME,
                BASE
            )
        ).toBeNull();
        expect(
            avatarObjectPath(
                `${BASE}/storage/v1/object/public/logos/${ME}/a.png`,
                ME,
                BASE
            )
        ).toBeNull();
        expect(avatarObjectPath("", ME, BASE)).toBeNull();
    });
});

describe("centreSquare", () => {
    it("crops the long side evenly", () => {
        expect(centreSquare(400, 300)).toEqual({ sx: 50, sy: 0, side: 300 });
        expect(centreSquare(300, 500)).toEqual({ sx: 0, sy: 100, side: 300 });
        expect(centreSquare(256, 256)).toEqual({ sx: 0, sy: 0, side: 256 });
    });
});
