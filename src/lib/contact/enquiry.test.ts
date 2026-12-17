import { describe, expect, it } from "vitest";
import { enquirySchema, enquiryText } from "@/lib/contact/enquiry";

const quick = { name: "Ada Lovelace", email: "ada@contoso.com", need: "SOC 2 readiness" };

describe("enquirySchema", () => {
  it("accepts the home quick form", () => {
    expect(enquirySchema.safeParse(quick).success).toBe(true);
  });

  it("accepts the full contact form", () => {
    const full = {
      ...quick,
      company: "Contoso",
      budget: "USD 10k to 25k",
      timeline: "This quarter",
      message: "We need a SOC 2 Type I by March and our AWS accounts are a mess.",
    };
    expect(enquirySchema.safeParse(full).success).toBe(true);
  });

  it("requires some detail about the need", () => {
    const r = enquirySchema.safeParse({ ...quick, need: "" });
    expect(r.success).toBe(false);
  });

  it("rejects a bad email", () => {
    expect(enquirySchema.safeParse({ ...quick, email: "nope" }).success).toBe(false);
  });

  it("parses a filled honeypot so the route can drop it silently", () => {
    const r = enquirySchema.safeParse({ ...quick, website: "spam" });
    expect(r.success && r.data.website).toBe("spam");
  });

  it("formats a readable email body", () => {
    const parsed = enquirySchema.parse({ ...quick, company: "Contoso" });
    const text = enquiryText(parsed);
    expect(text).toContain("Company: Contoso");
    expect(text).toContain("Need: SOC 2 readiness");
  });
});
