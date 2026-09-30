"use client";

import { useId, useState } from "react";
import { newsletterSchema } from "@/lib/newsletter/schema";
import { firstIssueMessage } from "@/lib/validation/messages";

type Props = {
  variant?: "footer" | "inline";
};

export function NewsletterForm({ variant = "inline" }: Props) {
  const inputId = useId();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setMessage("");

    const local = newsletterSchema.safeParse({ email, source: variant });
    if (!local.success) {
      setStatus("error");
      setMessage(firstIssueMessage(local.error, "Please enter a valid email address."));
      return;
    }

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: variant }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setStatus("error");
        setMessage(data.error ?? "We could not complete your subscription. Please try again.");
        return;
      }
      setStatus("ok");
      setMessage(data.message ?? "Thanks. You are subscribed.");
      setEmail("");
    } catch {
      setStatus("error");
      setMessage("Connection issue. Please try again shortly.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2" noValidate>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={inputId}>
          Email address
        </label>
        <input
          id={inputId}
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === "error") {
              setStatus("idle");
              setMessage("");
            }
          }}
          placeholder="you@company.com"
          aria-invalid={status === "error"}
          className="field flex-1 text-sm"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="min-h-11 rounded-full bg-signal px-5 text-sm font-medium text-white transition-colors hover:bg-signal-hover disabled:opacity-60"
        >
          {status === "loading" ? "Sending…" : "Subscribe"}
        </button>
      </div>
      {message ? (
        <p
          role={status === "error" ? "alert" : "status"}
          className={`text-xs leading-relaxed ${status === "error" ? "text-danger" : "text-ink-600"}`}
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
