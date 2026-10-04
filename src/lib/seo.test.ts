import { describe, expect, it } from "vitest";
import { content } from "@/lib/content";
import { organizationJsonLd } from "@/lib/seo";

describe("service SEO", () => {
  it("gives every service its own query-shaped title and a full description", async () => {
    const services = await content.getServices();
    const titles = services.map((s) => s.seo.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const s of services) {
      // A bare service name ("Automation") targets no query.
      expect(s.seo.title, s.slug).not.toBe(s.title);
      expect(s.seo.description.length, s.slug).toBeGreaterThanOrEqual(70);
      expect(s.seo.description.length, s.slug).toBeLessThanOrEqual(160);
    }
  });
});

describe("organizationJsonLd", () => {
  it("links the WebSite to the Organization", () => {
    const [org, site] = organizationJsonLd()["@graph"];
    expect(org["@type"]).toBe("Organization");
    expect(site.publisher).toEqual({ "@id": org["@id"] });
  });
});
