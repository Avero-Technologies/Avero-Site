"use client";

import Link from "next/link";
import { AnimatePresence, m } from "motion/react";
import { useMemo, useState } from "react";
import { fadeSwap } from "@/components/motion/transitions";
import { AveroSystemSchematic, type NodeId } from "@/components/visual/AveroSystemSchematic";
import { capabilityNodes } from "@/lib/site";
import type { Capability } from "@/types/content";

const relations: Record<NodeId, NodeId[]> = {
  ai: ["platform", "security", "engineering", "design"],
  engineering: ["design", "platform", "cloud", "ai"],
  cloud: ["platform", "security", "engineering", "ai"],
  platform: ["cloud", "security", "engineering", "ai"],
  security: ["cloud", "platform", "ai", "engineering"],
  design: ["engineering", "ai", "platform", "security"],
  labs: ["ai", "engineering", "design"],
};

export function CapabilityOrthograph({ capabilities }: { capabilities: Capability[] }) {
  const [activeId, setActiveId] = useState<NodeId>("ai");
  const byId = useMemo(() => new Map(capabilities.map((c) => [c.id, c])), [capabilities]);
  const active = byId.get(activeId);
  const meta = capabilityNodes.find((n) => n.id === activeId);
  const related = relations[activeId] ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      <AveroSystemSchematic activeId={activeId} onSelect={setActiveId} />

      <aside className="diagram-frame p-6 md:p-8" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={activeId} {...fadeSwap}>
            <p className="tech-label">
              {meta?.code} · {meta?.research ? "RESEARCH SPUR" : "ACTIVE DOMAIN"}
            </p>
            <h2 className="font-display mt-3 text-3xl md:text-4xl">
              {active?.name ?? meta?.label}
            </h2>
            <p className="mt-4 text-ink-600">{active?.summary}</p>

            <div className="mt-6 pt-5 shadow-[inset_0_1px_0_var(--hairline)]">
              <p className="tech-label mb-3">Connected systems</p>
              <ul className="flex flex-wrap gap-2">
                {related.map((id) => {
                  const n = capabilityNodes.find((c) => c.id === id);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setActiveId(id)}
                        className="schematic-chip bg-paper px-3 py-1.5 font-mono text-[11px] tracking-[0.08em] text-ink-800 shadow-hairline"
                      >
                        {n?.code}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {active ? (
              <ul className="mt-6 space-y-2 pt-5 shadow-[inset_0_1px_0_var(--hairline)]">
                {active.capabilities.slice(0, 5).map((item) => (
                  <li key={item} className="flex gap-3 text-sm text-ink-800">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      aria-hidden
                    />
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}

            <Link
              href={meta?.href ?? "/capabilities"}
              className="group mt-8 inline-flex items-center gap-2 font-medium text-ink-950 no-underline"
            >
              Open capability
              <span
                className="font-mono text-accent transition-transform group-hover:translate-x-0.5"
                aria-hidden
              >
                →
              </span>
            </Link>
          </m.div>
        </AnimatePresence>
      </aside>
    </div>
  );
}
