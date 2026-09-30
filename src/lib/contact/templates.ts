import { siteConfig } from "@/lib/site";

export type OutboundEmail = {
  subject: string;
  text: string;
  html: string;
};

type ContactAckInput = {
  name: string;
  intent: string;
  lookingToBuild: string;
};

const INTENT_LABELS: Record<string, string> = {
  general: "General inquiry",
  project: "Project discussion",
  partnership: "Partnership",
  careers: "Careers",
};

/**
 * The site's midnight palette, flattened to solid hex: many email clients (notably
 * Outlook) drop rgba and CSS variables, so translucent glass becomes its nearest solid.
 */
const THEME = {
  canvas: "#05060f",
  card: "#0a0c19",
  panel: "#10131f",
  line: "#1c2233",
  heading: "#d8ecf8",
  body: "#c7d3ea",
  muted: "#9da7ba",
  helper: "#7a849a",
  accent: "#b6d9fc",
  violet: "#663af3",
} as const;

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono',SFMono-Regular,Menlo,Consolas,monospace";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first || "there";
}

function intentLabel(intent: string): string {
  return INTENT_LABELS[intent] ?? intent;
}

function siteHost(): string {
  try {
    return new URL(siteConfig.url).host;
  } catch {
    return siteConfig.url;
  }
}

/** Small tracked-caps label, the email version of the site's eyebrow. */
function eyebrow(label: string): string {
  return `<p style="margin:0 0 12px 0;font-family:${MONO};font-size:11px;line-height:1.4;letter-spacing:0.12em;text-transform:uppercase;color:${THEME.muted};">${escapeHtml(label)}</p>`;
}

function heading(text: string): string {
  return `<h1 style="margin:0 0 16px 0;font-family:${FONT};font-size:26px;line-height:1.25;font-weight:500;letter-spacing:-0.01em;color:${THEME.heading};">${escapeHtml(text)}</h1>`;
}

function paragraph(html: string, color: string = THEME.body): string {
  return `<p style="margin:0 0 14px 0;font-family:${FONT};font-size:15px;line-height:1.65;color:${color};">${html}</p>`;
}

/** Framed detail rows, like the site's glass cards. */
function detailPanel(rows: { label: string; value: string }[]): string {
  const body = rows
    .map(
      ({ label, value }, i) => `
        <p style="margin:${i === 0 ? "0" : "14px"} 0 0 0;font-family:${MONO};font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:${THEME.helper};">${escapeHtml(label)}</p>
        <p style="margin:4px 0 0 0;font-family:${FONT};font-size:15px;line-height:1.5;color:${THEME.heading};">${escapeHtml(value)}</p>`,
    )
    .join("");
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${THEME.panel}" style="margin:8px 0 20px 0;background:${THEME.panel};border:1px solid ${THEME.line};border-radius:12px;">
      <tr><td style="padding:18px 20px;">${body}</td></tr>
    </table>`;
}

/** Pill CTA in the site's violet, the one chromatic accent. */
function button(label: string, href: string): string {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px 0;">
      <tr>
        <td bgcolor="${THEME.violet}" style="border-radius:999px;background:${THEME.violet};">
          <a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:14px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(label)} &rarr;</a>
        </td>
      </tr>
    </table>`;
}

function emailShell(options: {
  preheader: string;
  title: string;
  kicker: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  const { preheader, title, kicker, bodyHtml, footerNote } = options;
  const year = new Date().getFullYear();
  const logo = `${siteConfig.url.replace(/\/$/, "")}/brand/avero-mark-email.png`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: dark; supported-color-schemes: dark; }
    a { color: ${THEME.accent}; }
    @media (max-width: 600px) { .px { padding-left: 22px !important; padding-right: 22px !important; } }
  </style>
</head>
<body bgcolor="${THEME.canvas}" style="margin:0;padding:0;background:${THEME.canvas};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;visibility:hidden;mso-hide:all;">
    ${escapeHtml(preheader)}
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${THEME.canvas}" style="background:${THEME.canvas};">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${THEME.card}" style="max-width:560px;background:${THEME.card};border:1px solid ${THEME.line};border-radius:16px;">
          <tr>
            <td class="px" style="padding:28px 36px 22px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td width="44" style="vertical-align:middle;">
                    <img src="${escapeHtml(logo)}" width="40" height="40" alt="Avero" style="display:block;border:0;border-radius:10px;" />
                  </td>
                  <td style="vertical-align:middle;padding-left:12px;">
                    <p style="margin:0;font-family:${FONT};font-size:17px;line-height:1.1;font-weight:700;letter-spacing:-0.02em;color:${THEME.heading};">${escapeHtml(siteConfig.name)}</p>
                    <p style="margin:3px 0 0 0;font-family:${FONT};font-size:9px;line-height:1;letter-spacing:0.18em;text-transform:uppercase;color:${THEME.helper};">Technologies</p>
                  </td>
                  <td align="right" style="vertical-align:middle;font-family:${MONO};font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:${THEME.helper};">
                    ${escapeHtml(kicker)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 36px;" class="px">
              <div style="height:1px;line-height:1px;font-size:1px;background:${THEME.line};">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td class="px" style="padding:30px 36px 14px 36px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td class="px" style="padding:10px 36px 30px 36px;">
              <div style="height:1px;line-height:1px;font-size:1px;background:${THEME.line};margin-bottom:22px;">&nbsp;</div>
              <p style="margin:0 0 6px 0;font-family:${FONT};font-size:13px;font-weight:600;color:${THEME.body};">${escapeHtml(siteConfig.legalName)}</p>
              <p style="margin:0 0 4px 0;font-family:${FONT};font-size:13px;line-height:1.6;">
                <a href="mailto:${escapeHtml(siteConfig.email)}" style="color:${THEME.accent};text-decoration:none;">${escapeHtml(siteConfig.email)}</a>
                <span style="color:${THEME.helper};">&nbsp;&middot;&nbsp;</span>
                <a href="${escapeHtml(siteConfig.url)}" style="color:${THEME.accent};text-decoration:none;">${escapeHtml(siteHost())}</a>
              </p>
              <p style="margin:0;font-family:${MONO};font-size:12px;line-height:1.6;color:${THEME.helper};">
                ${escapeHtml(siteConfig.phoneDisplay)}&nbsp;&middot;&nbsp;${escapeHtml(siteConfig.phoneSecondaryDisplay)}
              </p>
              ${
                footerNote
                  ? `<p style="margin:16px 0 0 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${THEME.helper};">${footerNote}</p>`
                  : ""
              }
              <p style="margin:16px 0 0 0;font-family:${FONT};font-size:11px;line-height:1.6;color:${THEME.helper};">
                &copy; ${year} ${escapeHtml(siteConfig.legalName)}. ${escapeHtml(siteConfig.tagline)}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function contactAcknowledgementEmail(input: ContactAckInput): OutboundEmail {
  const name = firstName(input.name);
  const intent = intentLabel(input.intent);
  const topic = input.lookingToBuild.trim();
  const subject = `We received your message | ${siteConfig.legalName}`;

  const text = [
    `Hi ${name},`,
    "",
    "Thank you for reaching out to Avero Technologies.",
    "We have received your message and will reply with a clear next step.",
    "",
    "Your submission",
    `Intent: ${intent}`,
    `Topic: ${topic}`,
    "",
    "We typically respond within one business day.",
    "For anything urgent, reply to this email or call us:",
    siteConfig.phoneDisplay,
    siteConfig.phoneSecondaryDisplay,
    "",
    siteConfig.legalName,
    siteConfig.email,
    siteConfig.url,
  ].join("\n");

  const bodyHtml = [
    eyebrow("Message received"),
    heading(`Thanks, ${name}.`),
    paragraph(
      `Thank you for reaching out to <strong style="color:${THEME.heading};font-weight:600;">${escapeHtml(siteConfig.legalName)}</strong>. We have received your message and will reply with a clear next step.`,
    ),
    paragraph(
      "We typically respond within one business day. If your note is urgent, reply to this email or call us directly.",
      THEME.muted,
    ),
    detailPanel([
      { label: "Intent", value: intent },
      { label: "Topic", value: topic },
    ]),
    button("Visit our site", siteConfig.url),
  ].join("");

  return {
    subject,
    text,
    html: emailShell({
      preheader: "We received your message and will reply with a clear next step.",
      title: subject,
      kicker: "Talk to us",
      bodyHtml,
    }),
  };
}

export function newsletterConfirmationEmail(
  email: string,
  options: { returning?: boolean } = {},
): OutboundEmail {
  const returning = options.returning ?? false;
  const subject = returning
    ? "Welcome back to the Avero Newsletter"
    : "Welcome to the Avero Newsletter";
  const insightsUrl = `${siteConfig.url.replace(/\/$/, "")}/insights`;

  const text = [
    returning ? "Welcome back to the Avero Newsletter." : "Welcome to the Avero Newsletter.",
    "",
    `You're subscribed as ${email}.`,
    "",
    "Expect occasional, practical notes on engineering, architecture, security, and delivery, written for teams shipping production systems.",
    "",
    `Start with our latest insights: ${insightsUrl}`,
    "",
    "Low volume, no spam. To unsubscribe at any time, reply to this email and we'll remove you.",
    "",
    siteConfig.legalName,
    siteConfig.email,
    siteConfig.url,
  ].join("\n");

  const bodyHtml = [
    eyebrow(returning ? "Subscription renewed" : "Subscription confirmed"),
    heading(returning ? "Good to have you back." : "You're on the list."),
    paragraph(
      `Thanks for subscribing to the <strong style="color:${THEME.heading};font-weight:600;">Avero Newsletter</strong>.`,
    ),
    paragraph(
      "Expect occasional, practical notes on engineering, architecture, security, and delivery, written for teams shipping production systems.",
      THEME.muted,
    ),
    detailPanel([{ label: "Subscribed as", value: email }]),
    button("Read the latest insights", insightsUrl),
  ].join("");

  return {
    subject,
    text,
    html: emailShell({
      preheader: "Occasional, practical engineering notes from Avero Technologies.",
      title: subject,
      kicker: "Newsletter",
      bodyHtml,
      footerNote:
        "Low volume, no spam. To unsubscribe at any time, reply to this email and we'll remove you.",
    }),
  };
}

export function newsletterTeamNotifyEmail(
  email: string,
  source?: string,
  options: { returning?: boolean } = {},
): OutboundEmail {
  const returning = options.returning ?? false;
  const subject = returning
    ? "[Avero Newsletter] Subscriber returned"
    : "[Avero Newsletter] New subscriber";
  const when = new Date().toISOString();
  const sourceLabel = source ?? "site";

  const text = [
    returning ? "A previous subscriber re-subscribed" : "New newsletter subscription",
    "",
    `Email: ${email}`,
    `Source: ${sourceLabel}`,
    `Time: ${when}`,
  ].join("\n");

  const bodyHtml = [
    eyebrow("Internal notice"),
    heading(returning ? "Subscriber returned" : "New newsletter subscriber"),
    detailPanel([
      { label: "Email", value: email },
      { label: "Source", value: sourceLabel },
      { label: "Time", value: when },
    ]),
  ].join("");

  return {
    subject,
    text,
    html: emailShell({
      preheader: `${returning ? "Returning subscriber" : "New subscriber"}: ${email}`,
      title: subject,
      kicker: "Internal",
      bodyHtml,
    }),
  };
}
