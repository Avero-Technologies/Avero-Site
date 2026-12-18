import type { EnquiryInput } from "@/lib/contact/enquiry";
import type { OutboundEmail } from "@/lib/contact/templates";
import { siteConfig } from "@/lib/site";

/**
 * Auto reply sent to anyone who submits a form on the site, styled like the site itself
 * (BASTION: obsidian, bone, one ember accent). Solid hex only: many email clients drop
 * CSS variables and rgba. Table layout and inline styles for Outlook and Gmail.
 */
const C = {
  page: "#0A0A0B",
  card: "#131315",
  panel: "#1A1A1D",
  line: "#2A2A2E",
  bone: "#E9E5DC",
  body: "#C9C5BC",
  ash: "#8A8780",
  ember: "#FF5A1F",
} as const;

const SANS = "'Inter Tight','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const SERIF = "'Instrument Serif',Georgia,'Times New Roman',serif";
const MONO = "'JetBrains Mono',SFMono-Regular,Menlo,Consolas,monospace";

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const first = (name: string) => name.trim().split(/\s+/)[0] || "there";

const clip = (v: string, n: number) => (v.length > n ? v.slice(0, n - 1).trimEnd() + "…" : v);

function base(): string {
  return siteConfig.url.replace(/\/$/, "");
}

function rows(d: EnquiryInput): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (d.need) out.push({ label: "What you need", value: d.need });
  if (d.company) out.push({ label: "Company", value: d.company });
  if (d.timeline) out.push({ label: "Timeline", value: d.timeline });
  if (d.budget) out.push({ label: "Budget", value: d.budget });
  const msg = (d.message || "").trim();
  if (msg) out.push({ label: "Your message", value: clip(msg, 600) });
  return out;
}

const STEPS = [
  ["01", "An engineer reads it", "Not a sales team. The engineer who would do the work reviews your note, usually within one business day."],
  ["02", "A short scoping call", "If it helps, we suggest a 30 minute call to understand the system, the deadline and what success looks like."],
  ["03", "Scope in writing", "You receive a written scope with deliverables, timeline and a fixed price before any work starts."],
] as const;

export function enquiryAcknowledgementEmail(d: EnquiryInput): OutboundEmail {
  const name = first(d.name);
  const site = base();
  const host = site.replace(/^https?:\/\//, "");
  const email = siteConfig.email;
  const subject = "We received your message | Avero Technologies";

  const detail = rows(d)
    .map(
      (r, i) => `
      <tr><td style="padding:${i ? "16px" : "0"} 0 0 0;">
        <p style="margin:0;font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:${C.ash};">${esc(r.label)}</p>
        <p style="margin:6px 0 0 0;font-family:${SANS};font-size:15px;line-height:1.55;color:${C.bone};white-space:pre-line;">${esc(r.value)}</p>
      </td></tr>`,
    )
    .join("");

  const steps = STEPS.map(
    ([n, t, b], i) => `
      <tr>
        <td valign="top" width="46" style="padding:${i ? "18px" : "0"} 0 0 0;font-family:${MONO};font-size:12px;letter-spacing:0.1em;color:${C.ember};">${n}</td>
        <td valign="top" style="padding:${i ? "18px" : "0"} 0 0 0;">
          <p style="margin:0;font-family:${SANS};font-size:16px;line-height:1.35;font-weight:600;color:${C.bone};">${esc(t)}</p>
          <p style="margin:6px 0 0 0;font-family:${SANS};font-size:14px;line-height:1.6;color:${C.body};">${esc(b)}</p>
        </td>
      </tr>`,
  ).join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(subject)}</title>
<style>
  :root { color-scheme: dark; supported-color-schemes: dark; }
  a { color: ${C.bone}; }
  @media (max-width: 620px) { .px { padding-left: 24px !important; padding-right: 24px !important; } .h1 { font-size: 30px !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page};">Thanks, ${esc(name)}. An engineer will read your message and reply, usually within one business day.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page};">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">

      <tr><td class="px" style="padding:8px 40px 24px 40px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle" style="padding-right:12px;"><img src="${site}/assets/logo.png" width="34" height="34" alt="" style="display:block;border:0;border-radius:6px;"></td>
          <td valign="middle" style="font-family:${SANS};font-size:19px;font-weight:600;letter-spacing:-0.02em;color:${C.bone};">Avero <span style="font-family:${MONO};font-size:10px;font-weight:400;letter-spacing:0.22em;color:${C.ash};">TECHNOLOGIES</span></td>
        </tr></table>
      </td></tr>

      <tr><td bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.line};border-top:2px solid ${C.ember};border-radius:6px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td class="px" style="padding:40px 40px 8px 40px;">
            <p style="margin:0 0 18px 0;font-family:${MONO};font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:${C.ash};"><span style="color:${C.ember};">&#9679;</span>&nbsp; Message received</p>
            <h1 class="h1" style="margin:0 0 18px 0;font-family:${SANS};font-size:36px;line-height:1.08;font-weight:600;letter-spacing:-0.035em;color:${C.bone};">Thanks, ${esc(name)}. <span style="font-family:${SERIF};font-style:italic;font-weight:400;">We have it.</span></h1>
            <p style="margin:0 0 8px 0;font-family:${SANS};font-size:16px;line-height:1.65;color:${C.body};">Your message reached the Avero engineering team. An engineer will read it and reply to this address, usually within one business day. You do not need to send it again.</p>
          </td></tr>

          <tr><td class="px" style="padding:24px 40px 8px 40px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.panel}" style="background:${C.panel};border:1px solid ${C.line};border-radius:4px;">
              <tr><td style="padding:22px 24px;">
                <p style="margin:0 0 16px 0;font-family:${MONO};font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:${C.ember};">What you sent us</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${detail}</table>
              </td></tr>
            </table>
          </td></tr>

          <tr><td class="px" style="padding:28px 40px 8px 40px;">
            <p style="margin:0 0 18px 0;font-family:${MONO};font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:${C.ash};">What happens next</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${steps}</table>
          </td></tr>

          <tr><td class="px" style="padding:30px 40px 40px 40px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td bgcolor="${C.bone}" style="background:${C.bone};border-radius:2px;">
                <a href="${site}/services/index.html" style="display:inline-block;padding:14px 22px;font-family:${SANS};font-size:14px;font-weight:600;color:${C.page};text-decoration:none;">Explore our services &rarr;</a>
              </td>
              <td style="padding-left:18px;"><a href="${site}/insights/index.html" style="font-family:${SANS};font-size:14px;color:${C.bone};text-decoration:underline;">Read Field Notes</a></td>
            </tr></table>
          </td></tr>
        </table>
      </td></tr>

      <tr><td class="px" style="padding:22px 40px 0 40px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:4px;">
          <tr><td style="padding:16px 20px;font-family:${SANS};font-size:13.5px;line-height:1.6;color:${C.body};">
            <span style="font-family:${MONO};font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:${C.ember};">Incident in progress?</span><br>
            Reply to this email with INCIDENT in the subject line and a phone number, and tell us what you are seeing and when it started.
          </td></tr>
        </table>
      </td></tr>

      <tr><td class="px" style="padding:26px 40px 8px 40px;font-family:${SANS};font-size:12.5px;line-height:1.7;color:${C.ash};">
        Avero Technologies &middot; Islamabad, Pakistan &middot; Serving clients worldwide<br>
        <a href="${site}" style="color:${C.ash};text-decoration:underline;">${esc(host)}</a> &middot; <a href="mailto:${esc(email)}" style="color:${C.ash};text-decoration:underline;">${esc(email)}</a><br>
        You received this because you sent a message through our website. We only use it to reply to you.
      </td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;

  const textRows = rows(d).map((r) => `${r.label}: ${r.value}`).join("\n");
  const text = [
    `Thanks, ${name}. We have it.`,
    "",
    "Your message reached the Avero engineering team. An engineer will read it and reply to this address, usually within one business day. You do not need to send it again.",
    "",
    "WHAT YOU SENT US",
    textRows,
    "",
    "WHAT HAPPENS NEXT",
    ...STEPS.map(([n, t, b]) => `${n}  ${t}: ${b}`),
    "",
    "Incident in progress? Reply with INCIDENT in the subject line and a phone number.",
    "",
    `Explore our services: ${site}/services/index.html`,
    "",
    "Avero Technologies, Islamabad, Pakistan. Serving clients worldwide.",
    `${host} | ${email}`,
  ].join("\n");

  return { subject, html, text };
}
