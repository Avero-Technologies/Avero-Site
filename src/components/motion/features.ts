// Loaded lazily by MotionProvider so animation code stays out of the first-paint bundle.
// domMax (not domAnimation) because shared-layout pills and panel morphing need layout animations.
import { domMax } from "motion/react";

export default domMax;
