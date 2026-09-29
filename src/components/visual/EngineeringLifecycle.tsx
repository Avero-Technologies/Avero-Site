"use client";

import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { fadeSwap, uiSpring } from "@/components/motion/transitions";

const phases = [
  {
    id: "discover",
    title: "Discover",
    body: "Clarify constraints, risk, operators, and success criteria before architecture.",
  },
  {
    id: "design",
    title: "Design",
    body: "Define boundaries, interfaces, threat model, and delivery topology.",
  },
  {
    id: "build",
    title: "Build",
    body: "Implement with verification, reviewable changes, and operable defaults.",
  },
  {
    id: "secure",
    title: "Secure",
    body: "Embed controls in design and delivery: identity, supply chain, runtime.",
  },
  {
    id: "automate",
    title: "Automate",
    body: "Pipelines, infrastructure as code, and repeatable environment promotion.",
  },
  {
    id: "operate",
    title: "Operate",
    body: "Observability, incident readiness, capacity, and ownership.",
  },
  {
    id: "evolve",
    title: "Evolve",
    body: "Measure, refactor, and extend systems without rewriting identity.",
  },
] as const;

export function EngineeringLifecycle() {
  const [active, setActive] = useState<(typeof phases)[number]["id"]>("discover");
  const current = phases.find((p) => p.id === active) ?? phases[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
      <ol className="diagram-frame glass-list overflow-hidden">
        {phases.map((phase, index) => {
          const selected = phase.id === active;
          return (
            <li key={phase.id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => setActive(phase.id)}
                className={[
                  "relative isolate flex w-full items-center gap-4 px-4 py-4 text-left transition-colors",
                  selected ? "" : "hover:bg-frost",
                ].join(" ")}
              >
                {selected ? (
                  <m.span
                    layoutId="lifecycle-highlight"
                    className="absolute inset-0 -z-10 bg-frost-hover"
                    transition={uiSpring}
                    aria-hidden
                  />
                ) : null}
                <span className="font-mono text-xs text-ink-400">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="font-display text-lg text-ink-950">{phase.title}</span>
                {selected ? (
                  <m.span
                    layoutId="lifecycle-dot"
                    className="ml-auto h-2 w-2 rounded-full bg-accent"
                    transition={uiSpring}
                    aria-hidden
                  />
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
      <aside className="diagram-frame diagram-substrate p-6 md:p-8" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={current.id} {...fadeSwap}>
            <p className="tech-label">{current.title} phase</p>
            <h2 className="font-display mt-3 text-3xl">{current.title}</h2>
            <p className="mt-4 text-ink-700">{current.body}</p>
          </m.div>
        </AnimatePresence>
      </aside>
    </div>
  );
}
