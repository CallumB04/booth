import { describe, expect, it } from "vitest";
import { getBreadcrumb, getNavLink } from "./navigation";

describe("getBreadcrumb", () => {
    it("names the link for its own route", () => {
        expect(getBreadcrumb("/requests")).toEqual(["requests"]);
        expect(getBreadcrumb("/inbox")).toEqual(["inbox"]);
    });

    it("hides ids under a link", () => {
        expect(getBreadcrumb("/requests/7b1c")).toEqual(["requests"]);
    });

    it("names the section of knowledge and settings", () => {
        expect(getBreadcrumb("/knowledge/people")).toEqual([
            "knowledge",
            "people",
        ]);
        expect(getBreadcrumb("/settings/agent")).toEqual(["settings", "agent"]);
    });

    it("covers pages without a sidebar entry", () => {
        expect(getBreadcrumb("/new")).toEqual(["requests", "new request"]);
        expect(getBreadcrumb("/welcome")).toEqual(["create organisation"]);
        expect(getBreadcrumb("/invite/abc")).toEqual(["invitation"]);
    });

    it("does not match on a shared prefix", () => {
        expect(getNavLink("/sentinel")).toBeUndefined();
        expect(getBreadcrumb("/newsletter")).toEqual([]);
    });
});

describe("names match the breadcrumb", () => {
    it("names each knowledge section the same as its place in the address", async () => {
        const { KNOWLEDGE_KINDS } = await import(
            "../pages/Knowledge/knowledgeKinds"
        );
        for (const kind of KNOWLEDGE_KINDS) {
            expect(getBreadcrumb(`/knowledge/${kind.slug}`)).toEqual([
                "knowledge",
                kind.label,
            ]);
        }
    });
});
