import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

/**
 * Enquiries from the static site forms (home quick form and /contact).
 * The quick form sends name, email and a short "need"; the full form adds
 * company, budget, timeline and a longer message.
 */
export const enquirySchema = z
  .object({
    name: z.string().trim().min(2, "Please enter your full name").max(100, "Name is too long"),
    email: z
      .string()
      .trim()
      .pipe(z.email("Enter a valid work email"))
      .refine((v) => !v.toLowerCase().endsWith("@example.com"), "Please use your work email"),
    need: optionalText(200),
    message: optionalText(2000),
    company: optionalText(120),
    budget: optionalText(60),
    timeline: optionalText(60),
    source: optionalText(40),
    // Honeypot: accepted here so the route can drop it silently.
    website: optionalText(500),
  })
  .superRefine((v, ctx) => {
    const detail = `${v.need ?? ""} ${v.message ?? ""}`.trim();
    if (detail.length < 6) {
      ctx.addIssue({
        code: "custom",
        path: [v.message !== undefined ? "message" : "need"],
        message: "Please tell us a little about what you need",
      });
    }
  });

export type EnquiryInput = z.infer<typeof enquirySchema>;

export function enquiryText(d: EnquiryInput): string {
  const rows: [string, string | undefined][] = [
    ["Name", d.name],
    ["Email", d.email],
    ["Company", d.company],
    ["Need", d.need],
    ["Budget", d.budget],
    ["Timeline", d.timeline],
    ["Form", d.source],
  ];
  const head = rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
  return [...head, "", d.message || d.need || ""].join("\n");
}
