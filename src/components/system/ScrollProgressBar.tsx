"use client";

import { m, useScroll, useSpring } from "motion/react";

/** Top reading progress, spring-smoothed. Transform-only, so scrolling never triggers layout. */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 });

  return (
    <div className="scroll-signal" aria-hidden="true">
      <m.div className="scroll-signal__fill" style={{ scaleX }} />
    </div>
  );
}
