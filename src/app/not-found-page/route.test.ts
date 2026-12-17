import { describe, expect, it } from "vitest";
import { GET, HEAD } from "./route";

describe("not-found page route", () => {
  it("serves the site 404 page with a 404 status", async () => {
    const res = await GET();
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toMatch(/Page not found/);
    expect(html).toMatch(/noindex/);
  });

  it("answers HEAD with a 404 and no body", async () => {
    const res = await HEAD();
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("");
  });
});
