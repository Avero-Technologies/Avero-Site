/**
 * Where newsletter subscribers live. The previous in-memory Set forgot everyone on each
 * restart or deploy (and was per-instance), so existing subscribers were welcomed again.
 * In production we use Resend Contacts, which persists subscribers, tracks unsubscribes,
 * and is what Resend broadcasts send to.
 */

export type SubscriberStatus = "new" | "subscribed" | "unsubscribed";

export interface SubscriberStore {
  status(email: string): Promise<SubscriberStatus>;
  /** Adds a new subscriber, or re-subscribes one who previously unsubscribed. */
  subscribe(email: string, previous: SubscriberStatus): Promise<void>;
}

const RESEND_API = "https://api.resend.com";

export class ResendContactStore implements SubscriberStore {
  constructor(
    private apiKey: string,
    private segmentId?: string,
  ) {}

  private request(path: string, init?: RequestInit) {
    return fetch(`${RESEND_API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
    });
  }

  async status(email: string): Promise<SubscriberStatus> {
    const res = await this.request(`/contacts/${encodeURIComponent(email)}`);
    if (res.status === 404) return "new";
    if (!res.ok) throw new Error(`Contact lookup failed with status ${res.status}`);
    const contact = (await res.json()) as { unsubscribed?: boolean };
    return contact.unsubscribed ? "unsubscribed" : "subscribed";
  }

  async subscribe(email: string, previous: SubscriberStatus): Promise<void> {
    const res =
      previous === "new"
        ? await this.request("/contacts", {
            method: "POST",
            body: JSON.stringify({
              email,
              unsubscribed: false,
              ...(this.segmentId ? { segments: [{ id: this.segmentId }] } : {}),
            }),
          })
        : await this.request(`/contacts/${encodeURIComponent(email)}`, {
            method: "PATCH",
            body: JSON.stringify({ unsubscribed: false }),
          });
    if (!res.ok) throw new Error(`Contact save failed with status ${res.status}`);
  }
}

/** Local development only: forgets subscribers when the dev server restarts. */
export class MemoryStore implements SubscriberStore {
  private emails = new Map<string, SubscriberStatus>();

  async status(email: string): Promise<SubscriberStatus> {
    return this.emails.get(email) ?? "new";
  }

  async subscribe(email: string): Promise<void> {
    this.emails.set(email, "subscribed");
  }
}

const memory = new MemoryStore();

export function getSubscriberStore(): SubscriberStore {
  if ((process.env.EMAIL_PROVIDER ?? "console") === "resend") {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error("RESEND_API_KEY is required when EMAIL_PROVIDER=resend");
    return new ResendContactStore(key, process.env.RESEND_NEWSLETTER_SEGMENT_ID || undefined);
  }
  return memory;
}
