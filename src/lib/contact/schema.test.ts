import { describe, expect, it } from "vitest";
import { contactSchema } from "@/lib/contact/schema";
import { isPublic } from "@/lib/content/repository";
import { rateLimit } from "@/lib/contact/rate-limit";

const validBase = {
  name: "Ada Lovelace",
  workEmail: "ada@contoso.com",
  companySize: "51-200" as const,
  problem: "We need a secure cloud platform review for a multi-account estate.",
  timeline: "1-3m" as const,
  website: "",
};

describe("contactSchema", () => {
  it("accepts a valid payload", () => {
    const result = contactSchema.safeParse(validBase);
    expect(result.success).toBe(true);
  });

  it("rejects a short problem with a clear message", () => {
    const result = contactSchema.safeParse({ ...validBase, problem: "Too short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toMatch(/describe the problem/i);
    }
  });

  it("rejects a filled honeypot", () => {
    expect(contactSchema.safeParse({ ...validBase, website: "spam" }).success).toBe(false);
  });

  it("asks for company size and timeline in plain language", () => {
    const result = contactSchema.safeParse({ ...validBase, companySize: "", timeline: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const byPath = Object.fromEntries(
        result.error.issues.map((i) => [i.path.join("."), i.message]),
      );
      expect(byPath.companySize).toBe("Please select your company size");
      expect(byPath.timeline).toBe("Please select a timeline");
    }
  });
});

describe("visibility", () => {
  it("only treats public as public", () => {
    expect(isPublic("public")).toBe(true);
    expect(isPublic("draft")).toBe(false);
    expect(isPublic("internal")).toBe(false);
  });
});

describe("rateLimit", () => {
  it("blocks after max requests", () => {
    const key = `test-${Date.now()}`;
    expect(rateLimit(key, 2, 60_000).ok).toBe(true);
    expect(rateLimit(key, 2, 60_000).ok).toBe(true);
    expect(rateLimit(key, 2, 60_000).ok).toBe(false);
  });
});
