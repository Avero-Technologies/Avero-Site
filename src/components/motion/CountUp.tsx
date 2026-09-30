"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/**
 * Counts a numeric stat ("20+", "8") up from zero the first time it scrolls into view.
 * The server renders the final value, so no-JS visitors and crawlers always see it;
 * values without a leading number (e.g. "Open") render as-is.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduced = useReducedMotion();
  const match = /^(\d+)(.*)$/.exec(value);
  const armed = useRef(false);

  // Before it is seen, park the number at zero (off-screen, so the reset is invisible).
  useEffect(() => {
    const node = ref.current;
    if (!node || !match || reduced) return;
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return;
    node.textContent = `0${match[2]}`;
    armed.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!inView || !node || !match || !armed.current) return;
    const target = Number(match[1]);
    const controls = animate(0, target, {
      duration: Math.min(1.6, 0.6 + target / 40),
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        node.textContent = `${Math.round(v)}${match[2]}`;
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- value is static per mount
  }, [inView]);

  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}
