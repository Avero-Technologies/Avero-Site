import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: { to: string; from: string; subject: string }[] = [];
const contacts = new Map<string, { unsubscribed: boolean }>();

vi.mock("@/lib/contact/email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/contact/email")>();
  return {
    ...actual,
    getEmailProvider: () => ({
      send: async (input: { to: string; from: string; subject: string }) => {
        sent.push(input);
        return { id: "test" };
      },
    }),
  };
});

// Stand-in for Resend Contacts: survives across requests the way a real store does.
vi.mock("@/lib/newsletter/store", () => ({
  getSubscriberStore: () => ({
    status: async (email: string) => {
      const c = contacts.get(email);
      return !c ? "new" : c.unsubscribed ? "unsubscribed" : "subscribed";
    },
    subscribe: async (email: string) => {
      contacts.set(email, { unsubscribed: false });
    },
  }),
}));

const { POST } = await import("@/app/api/newsletter/route");

let ip = 0;
function subscribe(email: string) {
  ip += 1; // distinct client per request so the rate limiter stays out of the way
  return POST(
    new Request("http://localhost/api/newsletter", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${ip}` },
      body: JSON.stringify({ email, source: "footer" }),
    }),
  );
}

describe("POST /api/newsletter", () => {
  beforeEach(() => {
    sent.length = 0;
    contacts.clear();
    process.env.CONTACT_FROM_EMAIL = "noreply@averotechnologies.com";
    delete process.env.CONTACT_TO_EMAIL;
  });

  it("welcomes a new subscriber once, from Avero Newsletter", async () => {
    const res = await subscribe("Alex@Example.com");
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.alreadySubscribed).toBeUndefined();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("alex@example.com");
    expect(sent[0].from).toBe("Avero Newsletter <noreply@averotechnologies.com>");
    expect(sent[0].subject).toBe("Welcome to the Avero Newsletter");
  });

  it("does not email an existing subscriber again", async () => {
    await subscribe("alex@example.com");
    sent.length = 0;

    const res = await subscribe("ALEX@example.com");
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.alreadySubscribed).toBe(true);
    expect(data.message).toMatch(/already subscribed/i);
    expect(sent).toHaveLength(0);
  });

  it("re-subscribes someone who unsubscribed, with a welcome-back email", async () => {
    contacts.set("sam@example.com", { unsubscribed: true });

    const res = await subscribe("sam@example.com");

    expect(res.status).toBe(200);
    expect(contacts.get("sam@example.com")?.unsubscribed).toBe(false);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe("Welcome back to the Avero Newsletter");
  });
});
