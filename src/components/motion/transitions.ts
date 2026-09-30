import type { Transition } from "motion/react";

/** Snappy UI spring for pills, menus and panels. */
export const uiSpring: Transition = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 };

/** Softer spring for larger, decorative movement. */
export const softSpring: Transition = { type: "spring", stiffness: 120, damping: 20 };

/** Matches the CSS --ease-out token. */
export const easeOut = [0.22, 1, 0.36, 1] as const;

export const fadeSwap = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease: easeOut } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.16, ease: easeOut } },
};
