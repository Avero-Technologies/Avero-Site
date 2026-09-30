"use client";

import { m, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { softSpring } from "@/components/motion/transitions";
import { LineIcon } from "@/components/visual/LineIcon";

const pipeline = [
  "Build",
  "Unit + contract tests",
  "Supply-chain scan",
  "Policy gate",
  "Progressive deploy",
];

/**
 * Decorative hero composition: three floating glass panels that fan out from the centre
 * on load and drift at different depths on scroll. Illustrative UI only, hidden from AT.
 */
export function HeroGlassCards() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const sideDrift = useTransform(scrollYProgress, [0, 1], [70, -70]);
  const centerDrift = useTransform(scrollYProgress, [0, 1], [24, -24]);
  // Parallax is scroll-linked, so MotionConfig's reducedMotion does not cover it.
  const sideY: MotionValue<number> | number = reduced ? 0 : sideDrift;
  const centerY: MotionValue<number> | number = reduced ? 0 : centerDrift;

  return (
    <div
      ref={ref}
      aria-hidden
      className="relative mx-auto mt-16 h-[360px] w-full max-w-[980px] md:mt-20 md:h-[420px]"
    >
      {/* Left: delivery pipeline */}
      <m.div
        className="absolute left-0 top-12 hidden w-[300px] md:block lg:left-4"
        style={{ y: sideY }}
      >
        <m.div
          className="glass-modal p-5"
          initial={{ opacity: 0, x: 140, rotate: 0, scale: 0.94 }}
          animate={{ opacity: 0.8, x: 0, rotate: -6, scale: 1 }}
          transition={{ ...softSpring, delay: 0.45 }}
        >
          <PanelHeader title="Delivery pipeline" meta="main" />
          <ul className="mt-4 space-y-2.5">
            {pipeline.map((step, i) => (
              <li key={step} className="flex items-center gap-3 text-sm text-ink-700">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                    i < 4 ? "bg-frost-hover text-ink-950" : "text-ink-600 shadow-hairline"
                  }`}
                >
                  {i < 4 ? (
                    <m.span
                      initial={{ opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ ...softSpring, delay: 0.9 + i * 0.18 }}
                    >
                      ✓
                    </m.span>
                  ) : null}
                </span>
                {step}
              </li>
            ))}
          </ul>
        </m.div>
      </m.div>

      {/* Right: security posture */}
      <m.div
        className="absolute right-0 top-12 hidden w-[300px] md:block lg:right-4"
        style={{ y: sideY }}
      >
        <m.div
          className="glass-modal p-5"
          initial={{ opacity: 0, x: -140, rotate: 0, scale: 0.94 }}
          animate={{ opacity: 0.8, x: 0, rotate: 6, scale: 1 }}
          transition={{ ...softSpring, delay: 0.45 }}
        >
          <PanelHeader title="Security posture" meta="prod" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            {["SSO + MFA", "Least privilege", "Signed builds", "Secrets vault"].map((item) => (
              <span key={item} className="badge justify-center py-2">
                {item}
              </span>
            ))}
          </div>
          <div className="mt-4 rounded-md bg-frost px-3 py-2.5 text-xs text-ink-600 shadow-hairline">
            Controls enforced in the delivery path
          </div>
        </m.div>
      </m.div>

      {/* Center: system overview */}
      <div className="absolute inset-x-0 top-0 flex justify-center">
        <m.div className="w-full max-w-[400px]" style={{ y: centerY }}>
          <m.div
            className="glass-modal p-6"
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ ...softSpring, delay: 0.3 }}
          >
            <PanelHeader title="Avero system" meta="healthy" live />
            <div className="mt-5 grid grid-cols-3 gap-2">
              {(
                [
                  ["code", "Software"],
                  ["ai", "AI"],
                  ["cloud", "Cloud"],
                  ["platform", "Platform"],
                  ["shield", "Security"],
                  ["data", "Data"],
                ] as const
              ).map(([icon, label]) => (
                <div
                  key={label}
                  className="flex flex-col items-center gap-2 rounded-xl bg-paper py-3 shadow-hairline"
                >
                  <LineIcon name={icon} className="h-5 w-5 text-ink-800" />
                  <span className="text-xs text-ink-700">{label}</span>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs text-ink-600">
                <span>Error budget remaining</span>
                <span className="font-mono text-ink-800">SLO target</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-frost">
                <m.div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-arc to-ink-950"
                  style={{ width: "82%" }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.2, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>
            <div className="mt-5 flex min-h-11 items-center justify-center rounded-full bg-signal text-sm font-medium text-white">
              Start a project
            </div>
          </m.div>
        </m.div>
      </div>
    </div>
  );
}

function PanelHeader({
  title,
  meta,
  live = false,
}: {
  title: string;
  meta: string;
  live?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium text-ink-950">{title}</p>
      <span className="badge gap-1.5 font-mono text-[11px]">
        {live ? (
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
            <span className="relative h-1.5 w-1.5 rounded-full bg-success" />
          </span>
        ) : null}
        {meta}
      </span>
    </div>
  );
}
