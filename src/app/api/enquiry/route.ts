import { NextResponse } from "next/server";
import { getEmailProvider } from "@/lib/contact/email";
import { enquirySchema, enquiryText } from "@/lib/contact/enquiry";
import { clientIp, rateLimit } from "@/lib/contact/rate-limit";
import { contactAcknowledgementEmail } from "@/lib/contact/templates";
import { siteConfig } from "@/lib/site";
import { fieldErrorsFromZod } from "@/lib/validation/messages";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const limit = rateLimit(`contact:${clientIp(request.headers)}`);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: limit.retryAfterSec ? { "Retry-After": String(limit.retryAfterSec) } : undefined,
      },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "We could not read that submission. Please try again." },
      { status: 400 },
    );
  }

  const parsed = enquirySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Please correct the highlighted fields and try again.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  // Honeypot filled: pretend success so bots learn nothing.
  if (data.website) return NextResponse.json({ ok: true });

  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL ?? siteConfig.noreplyEmail;
  if (!to) {
    console.error("[enquiry] CONTACT_TO_EMAIL is not configured");
    return NextResponse.json(
      { ok: false, error: `Our form is not available right now. Please email ${siteConfig.email}.` },
      { status: 503 },
    );
  }

  const provider = getEmailProvider();
  try {
    await provider.send({
      to,
      from,
      replyTo: data.email,
      subject: `[Avero enquiry] ${data.name}${data.company ? ` / ${data.company}` : ""}`,
      text: enquiryText(data),
    });
  } catch (error) {
    console.error("[enquiry] delivery failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json(
      {
        ok: false,
        error: `We could not deliver your message right now. Please email ${siteConfig.email} or try again shortly.`,
      },
      { status: 502 },
    );
  }

  // Acknowledgement is best effort and never fails the submission.
  try {
    const ack = contactAcknowledgementEmail({
      name: data.name,
      problem: data.message || data.need || "",
    });
    await provider.send({
      to: data.email,
      from,
      replyTo: siteConfig.email,
      subject: ack.subject,
      text: ack.text,
      html: ack.html,
    });
  } catch (ackError) {
    console.error(
      "[enquiry] acknowledgement failed",
      ackError instanceof Error ? ackError.message : "unknown",
    );
  }

  return NextResponse.json({ ok: true });
}
