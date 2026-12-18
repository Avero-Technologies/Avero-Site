import { describe, expect, it } from "vitest";
import { enquiryAcknowledgementEmail } from "@/lib/contact/enquiry-email";
import { enquirySchema } from "@/lib/contact/enquiry";

const base = enquirySchema.parse({
  name: "Sara Khan",
  email: "sara@contoso.com",
  need: "Compliance and audit readiness",
  company: "Contoso",
  message: "We need SOC 2 Type I before a customer deal in March.",
});

describe("enquiryAcknowledgementEmail", () => {
  it("greets by first name and echoes what was sent", () => {
    const m = enquiryAcknowledgementEmail(base);
    expect(m.subject).toBe("We received your message | Avero Technologies");
    expect(m.html).toContain("Thanks, Sara.");
    expect(m.html).toContain("Compliance and audit readiness");
    expect(m.html).toContain("Contoso");
    expect(m.text).toContain("What you need: Compliance and audit readiness");
    expect(m.text).toContain("WHAT HAPPENS NEXT");
  });

  it("escapes user content", () => {
    const m = enquiryAcknowledgementEmail({ ...base, message: "A & B <img src=x onerror=alert(1)>" });
    expect(m.html).toContain("A &amp; B &lt;img");
    expect(m.html).not.toContain("<img src=x");
  });

  it("uses no long dashes and names no person other than the sender", () => {
    const m = enquiryAcknowledgementEmail(base);
    expect(m.html + m.text).not.toMatch(/[–—]/);
    expect((m.html + m.text).toLowerCase()).not.toContain("abdul");
  });

  it("omits empty fields", () => {
    const m = enquiryAcknowledgementEmail(enquirySchema.parse({ name: "Lee", email: "lee@contoso.com", need: "Kubernetes help" }));
    expect(m.text).not.toContain("Company:");
    expect(m.text).not.toContain("Budget:");
  });
});
