"use client";

import Link from "next/link";
import {
  m,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { softSpring, uiSpring } from "@/components/motion/transitions";
import { LineIcon, type LineIconName } from "@/components/visual/LineIcon";

const pipeline = [
  "Build",
  "Unit + contract tests",
  "Supply-chain scan",
  "Policy gate",
  "Progressive deploy",
];

const controls = ["SSO + MFA", "Least privilege", "Signed builds", "Secrets vault"];

const domains: { icon: LineIconName; label: string; href: string }[] = [
  { icon: "code", label: "Software", href: "/services/software-engineering" },
  { icon: "ai", label: "AI", href: "/services/generative-ai-systems" },
  { icon: "cloud", label: "Cloud", href: "/services/cloud-architecture" },
  { icon: "platform", label: "Platform", href: "/services/platform-engineering" },
  { icon: "shield", label: "Security", href: "/security" },
  { icon: "design", label: "Design", href: "/services/ui-ux-design" },
];

/**
 * Hero composition: three glass panels that fan out on load, drift with scroll, tilt toward
 * the cursor, and link to the part of the site each one represents.
 */
export function HeroGlassCards() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [front, setFront] = useState<"left" | "right" | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const sideDrift = useTransform(scrollYProgress, [0, 1], [70, -70]);
  const centerDrift = useTransform(scrollYProgress, [0, 1], [24, -24]);
  // Parallax is scroll-linked, so MotionConfig's reducedMotion does not cover it.
  const sideY: MotionValue<number> | number = reduced ? 0 : sideDrift;
  const centerY: MotionValue<number> | number = reduced ? 0 : centerDrift;

  return (
    <div
      ref={ref}
      className="relative mx-auto mt-16 h-[360px] w-full max-w-[980px] md:mt-20 md:h-[420px]"
    >
      {/* Left: delivery pipeline */}
      <m.div
        className="absolute left-0 top-12 hidden w-[300px] md:block lg:left-4"
        style={{ y: sideY, zIndex: front === "left" ? 30 : 10 }}
        onPointerEnter={() => setFront("left")}
        onPointerLeave={() => setFront(null)}
      >
        <m.div
          initial={{ opacity: 0, x: 140, rotate: 0, scale: 0.94 }}
          animate={{ opacity: 1, x: 0, rotate: -6, scale: 1 }}
          transition={{ ...softSpring, delay: 0.45 }}
        >
          <div className="opacity-80 transition-opacity duration-300 hover:opacity-100 focus-within:opacity-100">
            <TiltCard>
              <Link
                href="/services/devops-and-cicd"
                aria-label="Delivery pipeline: explore DevOps and CI/CD"
                className="group/card block p-5 no-underline"
                onFocus={() => setFront("left")}
                onBlur={() => setFront(null)}
              >
                <PanelHeader title="Delivery pipeline" meta="main" />
                <ul className="mt-4 space-y-2.5">
                  {pipeline.map((step, i) => (
                    <li key={step} className="flex items-center gap-3 text-sm text-ink-700">
                      <span
                        className={`relative inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                          i < 4 ? "bg-frost-hover text-ink-950" : "text-ink-600 shadow-hairline"
                        }`}
                        aria-hidden
                      >
                        {i < 4 ? (
                          <m.span
                            initial={{ opacity: 0, scale: 0.4 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ ...softSpring, delay: 0.9 + i * 0.18 }}
                          >
                            ✓
                          </m.span>
                        ) : (
                          // The last stage "deploys" while the card is hovered or focused.
                          <span className="absolute inset-0 flex scale-50 items-center justify-center rounded-full bg-success/25 text-success opacity-0 transition-all duration-300 group-hover/card:scale-100 group-hover/card:opacity-100 group-focus-visible/card:scale-100 group-focus-visible/card:opacity-100">
                            ✓
                          </span>
                        )}
                      </span>
                      {step}
                    </li>
                  ))}
                </ul>
                <CardCta label="Explore delivery" />
              </Link>
            </TiltCard>
          </div>
        </m.div>
      </m.div>

      {/* Right: security posture */}
      <m.div
        className="absolute right-0 top-12 hidden w-[300px] md:block lg:right-4"
        style={{ y: sideY, zIndex: front === "right" ? 30 : 10 }}
        onPointerEnter={() => setFront("right")}
        onPointerLeave={() => setFront(null)}
      >
        <m.div
          initial={{ opacity: 0, x: -140, rotate: 0, scale: 0.94 }}
          animate={{ opacity: 1, x: 0, rotate: 6, scale: 1 }}
          transition={{ ...softSpring, delay: 0.45 }}
        >
          <div className="opacity-80 transition-opacity duration-300 hover:opacity-100 focus-within:opacity-100">
            <TiltCard>
              <Link
                href="/security"
                aria-label="Security posture: see how we secure delivery"
                className="group/card block p-5 no-underline"
                onFocus={() => setFront("right")}
                onBlur={() => setFront(null)}
              >
                <PanelHeader title="Security posture" meta="prod" />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {controls.map((item, i) => (
                    <span
                      key={item}
                      className="badge justify-center py-2 transition-colors duration-300 group-hover/card:bg-frost-hover group-hover/card:text-white group-focus-visible/card:text-white"
                      style={{ transitionDelay: `${i * 60}ms` }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
                <div className="mt-4 rounded-md bg-frost px-3 py-2.5 text-xs text-ink-600 shadow-hairline">
                  Controls enforced in the delivery path
                </div>
                <CardCta label="See security" />
              </Link>
            </TiltCard>
          </div>
        </m.div>
      </m.div>

      {/* Center: system overview */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center">
        <m.div className="pointer-events-auto w-full max-w-[400px]" style={{ y: centerY }}>
          <m.div
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ ...softSpring, delay: 0.3 }}
          >
            <TiltCard strength={5}>
              <div className="p-6">
                <Link
                  href="/capabilities"
                  className="-m-1 block rounded-lg p-1 no-underline transition-colors hover:bg-frost"
                  aria-label="Avero system: explore all capabilities"
                >
                  <PanelHeader title="Avero system" meta="healthy" live />
                </Link>
                <ul className="mt-5 grid grid-cols-3 gap-2">
                  {domains.map(({ icon, label, href }) => (
                    <li key={label}>
                      <m.div
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.96 }}
                        transition={uiSpring}
                      >
                        <Link
                          href={href}
                          className="flex flex-col items-center gap-2 rounded-xl bg-paper py-3 no-underline shadow-hairline transition-colors hover:bg-frost-hover hover:shadow-hairline-strong"
                        >
                          <LineIcon name={icon} className="h-5 w-5 text-ink-800" />
                          <span className="text-xs text-ink-700">{label}</span>
                        </Link>
                      </m.div>
                    </li>
                  ))}
                </ul>
                <div className="mt-5" aria-hidden>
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
                <Link
                  href="/contact"
                  className="mt-5 flex min-h-11 items-center justify-center gap-2 rounded-full bg-signal text-sm font-medium text-white no-underline transition-[background-color,transform] duration-200 hover:bg-signal-hover active:scale-[0.97]"
                >
                  Book a 30-minute call <span aria-hidden>→</span>
                </Link>
              </div>
            </TiltCard>
          </m.div>
        </m.div>
      </div>
    </div>
  );
}

/**
 * Glass panel that tilts toward the cursor with a soft glare. Mouse/pen only: touch has no
 * hover, and reduced motion keeps it flat.
 */
function TiltCard({ children, strength = 8 }: { children: ReactNode; strength?: number }) {
  const reduced = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 220, damping: 22, mass: 0.6 };
  const rotateX = useSpring(useTransform(py, [0, 1], [strength, -strength]), spring);
  const rotateY = useSpring(useTransform(px, [0, 1], [-strength, strength]), spring);
  const glareX = useTransform(px, [0, 1], [0, 100]);
  const glareY = useTransform(py, [0, 1], [0, 100]);
  const glare = useMotionTemplate`radial-gradient(320px circle at ${glareX}% ${glareY}%, rgba(186,215,247,0.12), transparent 65%)`;
  const [hovering, setHovering] = useState(false);

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (reduced || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  }

  function reset() {
    setHovering(false);
    px.set(0.5);
    py.set(0.5);
  }

  return (
    <m.div
      className="glass-modal relative overflow-hidden"
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      whileHover={reduced ? undefined : { scale: 1.02 }}
      transition={uiSpring}
      onPointerMove={onMove}
      onPointerEnter={(e) => e.pointerType !== "touch" && setHovering(true)}
      onPointerLeave={reset}
    >
      <m.div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{ background: glare, opacity: hovering && !reduced ? 1 : 0 }}
      />
      <div className="relative">{children}</div>
    </m.div>
  );
}

function CardCta({ label }: { label: string }) {
  return (
    <p
      aria-hidden
      className="mt-4 flex items-center gap-1.5 text-xs font-medium text-accent opacity-0 transition-all duration-300 group-hover/card:translate-x-0.5 group-hover/card:opacity-100 group-focus-visible/card:opacity-100"
    >
      {label} <span>→</span>
    </p>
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
          <span className="relative flex h-1.5 w-1.5" aria-hidden>
            <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
            <span className="relative h-1.5 w-1.5 rounded-full bg-success" />
          </span>
        ) : null}
        {meta}
      </span>
    </div>
  );
}
