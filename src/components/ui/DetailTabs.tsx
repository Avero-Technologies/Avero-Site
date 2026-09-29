"use client";

import { AnimatePresence, m } from "motion/react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { fadeSwap, uiSpring } from "@/components/motion/transitions";

export type DetailTab = {
  id: string;
  label: string;
  body: React.ReactNode;
};

type DetailTabsProps = {
  tabs: DetailTab[];
  eyebrow?: string;
};

export function DetailTabs({ tabs, eyebrow = "Details" }: DetailTabsProps) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  if (!current) return null;

  const index = tabs.indexOf(current);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : e.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    setActive(tabs[next].id);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="glass-card overflow-hidden">
      <div className="px-4 pt-5 shadow-[inset_0_-1px_0_var(--hairline)] sm:px-6">
        <p className="tech-label">{eyebrow}</p>
        <div
          role="tablist"
          aria-label={eyebrow}
          onKeyDown={onKeyDown}
          className="mt-4 flex gap-1.5 overflow-x-auto pb-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab, i) => {
            const selected = tab.id === current.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={selected ? `${baseId}-panel` : undefined}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(tab.id)}
                className={`relative isolate shrink-0 rounded-full px-4 py-2 text-sm font-medium shadow-hairline transition-colors duration-200 ${
                  selected ? "text-white" : "text-ink-600 hover:bg-frost hover:text-white"
                }`}
              >
                {selected ? (
                  <m.span
                    layoutId={`${baseId}-tab-pill`}
                    className="absolute inset-0 -z-10 rounded-full bg-frost-hover shadow-hairline-strong"
                    transition={uiSpring}
                    aria-hidden
                  />
                ) : null}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${current.id}`}
        className="diagram-substrate relative min-h-[260px]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={current.id} className="grid gap-6 p-6 md:grid-cols-12 md:p-8" {...fadeSwap}>
            <div className="md:col-span-4">
              <p className="tech-label">
                {String(index + 1).padStart(2, "0")} / {String(tabs.length).padStart(2, "0")}
              </p>
              <h2 className="font-display text-skywash mt-3 text-2xl md:text-[28px]">
                {current.label}
              </h2>
            </div>
            <div className="md:col-span-8">
              <div className="text-base leading-relaxed text-ink-700 md:text-lg">
                {current.body}
              </div>
            </div>
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
