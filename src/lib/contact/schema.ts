import { z } from "zod";

export const companySizes = [
  { value: "1-10", label: "1-10 people" },
  { value: "11-50", label: "11-50 people" },
  { value: "51-200", label: "51-200 people" },
  { value: "201-1000", label: "201-1,000 people" },
  { value: "1000+", label: "More than 1,000 people" },
] as const;

export const timelines = [
  { value: "asap", label: "As soon as possible" },
  { value: "1-3m", label: "1-3 months" },
  { value: "3-6m", label: "3-6 months" },
  { value: "exploratory", label: "Exploring options" },
] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(100, "Name is too long"),
  workEmail: z
    .string()
    .trim()
    .pipe(z.email("Enter a valid work email"))
    .refine((v) => !v.toLowerCase().endsWith("@example.com"), "Please use your work email"),
  companySize: z.enum(
    companySizes.map((s) => s.value),
    { error: "Please select your company size" },
  ),
  problem: z
    .string()
    .trim()
    .min(20, "Please describe the problem in a sentence or two")
    .max(2000, "Please keep this under 2,000 characters"),
  timeline: z.enum(
    timelines.map((t) => t.value),
    { error: "Please select a timeline" },
  ),
  website: z.string().max(0).optional().or(z.literal("")),
});

export type ContactInput = z.infer<typeof contactSchema>;
