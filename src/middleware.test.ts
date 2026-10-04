import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/contact/rate-limit";
import { middleware } from "@/middleware";

function get(path: string, headers: Record<string, string>) {
  return middleware(new NextRequest(`http://localhost${path}`, { headers }));
}

describe("middleware rate limit", () => {
  it("returns 429 with Retry-After once an IP passes the ceiling", () => {
    const headers = { "x-forwarded-for": "203.0.113.7" };
    for (let i = 0; i < 300; i++) expect(get("/", headers).status).toBe(200);
    const blocked = get("/", headers);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    // Another client is unaffected.
    expect(get("/", { "x-forwarded-for": "203.0.113.8" }).status).toBe(200);
  });

  it("cannot be bypassed by forging the left side of X-Forwarded-For", () => {
    for (let i = 0; i < 300; i++) get("/", { "x-forwarded-for": `10.0.0.${i}, 203.0.113.9` });
    expect(get("/", { "x-forwarded-for": "1.2.3.4, 203.0.113.9" }).status).toBe(429);
  });

  it("rejects oversized API bodies", () => {
    const res = middleware(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: { "content-length": "999999", "x-forwarded-for": "203.0.113.10" },
      }),
    );
    expect(res.status).toBe(413);
  });
});

describe("clientIp", () => {
  it("falls back to x-real-ip, then unknown", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.1" }))).toBe("198.51.100.1");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
