"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { companySizes, contactSchema, timelines } from "@/lib/contact/schema";
import { fieldErrorsFromZod } from "@/lib/validation/messages";

type FieldErrors = Record<string, string[] | undefined>;

const fieldClass = "field";

const fieldErrorClass = "field bg-danger/[0.06]";

export function ContactForm() {
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFieldErrors({});
    setSuccess(false);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    const local = contactSchema.safeParse(payload);
    if (!local.success) {
      setFieldErrors(fieldErrorsFromZod(local.error));
      setError("Please correct the highlighted fields and try again.");
      setPending(false);
      return;
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        fieldErrors?: FieldErrors;
      };

      if (!res.ok || !data.ok) {
        setFieldErrors(data.fieldErrors ?? {});
        setError(data.error ?? "Unable to send your request. Please try again.");
        return;
      }

      setSuccess(true);
      form.reset();
    } catch {
      setError("Connection issue. Please check your network and try again.");
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <div role="status" className="glass-modal p-6 md:p-8">
        <p className="tech-label">Request received</p>
        <h3 className="font-display mt-3 text-2xl text-ink-950">Thank you. We got your request.</h3>
        <p className="mt-3 max-w-lg text-sm text-ink-700">
          We sent a confirmation to your email. We will reply with times for your 30-minute call,
          usually within one business day.
        </p>
        <div className="mt-6">
          <Button type="button" variant="secondary" onClick={() => setSuccess(false)}>
            Send another request
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Field
          id="name"
          label="Name"
          name="name"
          required
          autoComplete="name"
          errors={fieldErrors.name}
        />
        <Field
          id="workEmail"
          label="Work email"
          name="workEmail"
          type="email"
          required
          autoComplete="email"
          errors={fieldErrors.workEmail}
        />
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="min-w-0">
          <label
            id="companySize-label"
            htmlFor="companySize"
            className="mb-1.5 block text-sm font-medium text-ink-800"
          >
            Company size
          </label>
          <Select
            id="companySize"
            name="companySize"
            labelId="companySize-label"
            placeholder="Select a size"
            options={companySizes}
            invalid={Boolean(fieldErrors.companySize)}
            describedBy={fieldErrors.companySize ? "companySize-error" : undefined}
          />
          <FieldError id="companySize-error" errors={fieldErrors.companySize} />
        </div>

        <div className="min-w-0">
          <label
            id="timeline-label"
            htmlFor="timeline"
            className="mb-1.5 block text-sm font-medium text-ink-800"
          >
            Timeline
          </label>
          <Select
            id="timeline"
            name="timeline"
            labelId="timeline-label"
            placeholder="Select a timeline"
            options={timelines}
            invalid={Boolean(fieldErrors.timeline)}
            describedBy={fieldErrors.timeline ? "timeline-error" : undefined}
          />
          <FieldError id="timeline-error" errors={fieldErrors.timeline} />
        </div>
      </div>

      <div className="min-w-0">
        <label htmlFor="problem" className="mb-1.5 block text-sm font-medium text-ink-800">
          What problem are you trying to solve?
        </label>
        <textarea
          id="problem"
          name="problem"
          required
          rows={5}
          maxLength={2000}
          className={`${fieldErrors.problem?.length ? fieldErrorClass : fieldClass} py-2.5`}
          aria-invalid={Boolean(fieldErrors.problem)}
          aria-describedby={fieldErrors.problem ? "problem-error" : undefined}
          placeholder="What is broken, slow, or risky today, and what would success look like?"
        />
        <FieldError id="problem-error" errors={fieldErrors.problem} />
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md bg-danger/[0.08] px-4 py-3 text-sm text-danger shadow-[inset_0_0_0_1px_rgba(242,136,122,0.3)]"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Request my call"}
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  name,
  type = "text",
  required,
  autoComplete,
  errors,
}: {
  id: string;
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  errors?: string[];
}) {
  const errorId = `${id}-error`;
  const hasError = Boolean(errors?.length);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-800">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        maxLength={254}
        className={hasError ? fieldErrorClass : fieldClass}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
      />
      <FieldError id={errorId} errors={errors} />
    </div>
  );
}

function FieldError({ id, errors }: { id: string; errors?: string[] }) {
  if (!errors?.length) return null;
  return (
    <p id={id} className="mt-1.5 break-words text-sm leading-snug text-danger">
      {errors[0]}
    </p>
  );
}
