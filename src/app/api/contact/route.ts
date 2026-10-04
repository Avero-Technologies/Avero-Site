import { NextResponse } from "next/server";
import { getEmailProvider } from "@/lib/contact/email";
import { clientIp, rateLimit } from "@/lib/contact/rate-limit";
import { contactSchema } from "@/lib/contact/schema";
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

  if (typeof json !== "object" || json === null) {
    return NextResponse.json(
      { ok: false, error: "Please complete the form and try again." },
      { status: 400 },
    );
  }

  const parsed = contactSchema.safeParse(json);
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
  if (data.website) {
    return NextResponse.json({ ok: true });
  }

  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL ?? siteConfig.noreplyEmail;

  if (!to) {
    console.warn("[contact] CONTACT_TO_EMAIL is not configured; using console provider only.");
  }

  const text = [
    "Call request",
    `Name: ${data.name}`,
    `Work email: ${data.workEmail}`,
    `Company size: ${data.companySize}`,
    `Timeline: ${data.timeline}`,
    "",
    data.problem,
  ].join("\n");

  try {
    const provider = getEmailProvider();
    await provider.send({
      to: to || "dev-null@localhost",
      from,
      replyTo: data.workEmail,
      subject: `[Avero call request] ${data.name} / ${data.companySize} people`,
      text,
    });

    // Acknowledgement to the sender — best-effort; do not fail the submission if this fails.
    try {
      const ack = contactAcknowledgementEmail({
        name: data.name,
        problem: data.problem,
      });
      await provider.send({
        to: data.workEmail,
        from,
        replyTo: siteConfig.email,
        subject: ack.subject,
        text: ack.text,
        html: ack.html,
      });
    } catch (ackError) {
      console.error(
        "[contact] acknowledgement failed",
        ackError instanceof Error ? ackError.message : "unknown",
      );
    }
  } catch (error) {
    console.error("[contact] delivery failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json(
      {
        ok: false,
        error: `We could not deliver your message right now. Please email ${siteConfig.email} or try again shortly.`,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
