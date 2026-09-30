import { NextResponse } from "next/server";
import { getEmailProvider, withSenderName } from "@/lib/contact/email";
import { rateLimit } from "@/lib/contact/rate-limit";
import { newsletterConfirmationEmail, newsletterTeamNotifyEmail } from "@/lib/contact/templates";
import { newsletterSchema } from "@/lib/newsletter/schema";
import { getSubscriberStore, type SubscriberStatus } from "@/lib/newsletter/store";
import { siteConfig } from "@/lib/site";
import { fieldErrorsFromZod, firstIssueMessage } from "@/lib/validation/messages";

export const runtime = "nodejs";

const NEWSLETTER_SENDER = "Avero Newsletter";

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const limited = rateLimit(
    `newsletter:${ip}`,
    Number(process.env.NEWSLETTER_RATE_LIMIT_MAX ?? 8),
    Number(process.env.NEWSLETTER_RATE_LIMIT_WINDOW_MS ?? 600_000),
  );
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "We could not read that request. Please try again." },
      { status: 400 },
    );
  }

  const parsed = newsletterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: firstIssueMessage(parsed.error, "Please enter a valid email address."),
        fieldErrors: fieldErrorsFromZod(parsed.error),
      },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const source = parsed.data.source ?? "site";

  // Persist first: the subscriber list, not the welcome email, is the source of truth.
  let previous: SubscriberStatus;
  try {
    const store = getSubscriberStore();
    previous = await store.status(email);
    if (previous === "subscribed") {
      return NextResponse.json({
        ok: true,
        alreadySubscribed: true,
        message: "You're already subscribed with this email. Thanks for reading.",
      });
    }
    await store.subscribe(email, previous);
  } catch (error) {
    console.error(
      "[newsletter] subscriber store failed",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      {
        error: `We could not complete your subscription right now. Please email ${siteConfig.email} or try again shortly.`,
      },
      { status: 502 },
    );
  }

  const returning = previous === "unsubscribed";
  const address = process.env.CONTACT_FROM_EMAIL ?? siteConfig.noreplyEmail;
  const teamTo = process.env.CONTACT_TO_EMAIL;

  // The subscription is saved, so an email failure is logged rather than surfaced:
  // retrying would now (correctly) report "already subscribed" instead of re-sending.
  try {
    const provider = getEmailProvider();
    const welcome = newsletterConfirmationEmail(email, { returning });
    await provider.send({
      to: email,
      from: withSenderName(NEWSLETTER_SENDER, address),
      replyTo: siteConfig.email,
      subject: welcome.subject,
      text: welcome.text,
      html: welcome.html,
    });

    if (teamTo) {
      const notify = newsletterTeamNotifyEmail(email, source, { returning });
      await provider.send({
        to: teamTo,
        from: withSenderName(NEWSLETTER_SENDER, address),
        subject: notify.subject,
        text: notify.text,
        html: notify.html,
      });
    }
  } catch (error) {
    console.error(
      "[newsletter] welcome or notify email failed",
      error instanceof Error ? error.message : "unknown",
    );
  }

  return NextResponse.json({
    ok: true,
    message: returning
      ? "Welcome back. You're subscribed again."
      : "You're subscribed. Check your inbox for a welcome email.",
  });
}
