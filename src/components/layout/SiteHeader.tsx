"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { easeOut, uiSpring } from "@/components/motion/transitions";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Section";
import { navPrimary, siteConfig, type NavItem } from "@/lib/site";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const panelId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const activeItem = navPrimary.find((i) => i.label === activePanel && i.children?.length);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
    setActivePanel(null);
  }, [pathname]);

  useEffect(() => {
    function onScroll() {
      headerRef.current?.classList.toggle("site-header--scrolled", window.scrollY > 12);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        const trigger = headerRef.current?.querySelector<HTMLButtonElement>(
          'nav[aria-label="Primary"] button[aria-expanded="true"]',
        );
        setOpen(false);
        setActivePanel(null);
        trigger?.focus();
      }
    }
    function onPointer(e: MouseEvent) {
      if (!headerRef.current?.contains(e.target as Node)) setActivePanel(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, []);

  const closePanel = () => setActivePanel(null);

  return (
    <header ref={headerRef} className="site-header sticky top-0 z-50">
      <Container>
        <div className="relative flex h-16 items-center justify-between gap-4 md:h-[4.25rem]">
          <Link
            href="/"
            className="group no-underline"
            onClick={() => setOpen(false)}
            aria-label={`${siteConfig.legalName} home`}
          >
            <Logo />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-0.5 xl:flex"
            onMouseLeave={() => setHovered(null)}
          >
            {navPrimary.map((item) => (
              <DesktopItem
                key={item.href + item.label}
                item={item}
                open={activePanel === item.label}
                highlighted={(hovered ?? activePanel) === item.label}
                onHover={() => setHovered(item.label)}
                onToggle={() => setActivePanel((c) => (c === item.label ? null : item.label))}
              />
            ))}
          </nav>

          <div className="hidden items-center gap-3 xl:flex">
            <Button href="/contact" size="sm">
              Book a 30-minute call
            </Button>
          </div>

          <div className="flex items-center gap-2 xl:hidden">
            <button
              type="button"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-frost text-ink-800 shadow-hairline"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              <MenuGlyph open={open} />
            </button>
          </div>

          {/* One centred panel for every section: it never overflows the viewport. */}
          <div className="pointer-events-none absolute left-1/2 top-full hidden w-[min(760px,calc(100vw-2rem))] -translate-x-1/2 pt-3 xl:block">
            <AnimatePresence>
              {activeItem ? (
                <m.div
                  key="mega"
                  className="nav-mega pointer-events-auto"
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.14 } }}
                  transition={uiSpring}
                  style={{ transformOrigin: "top center" }}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <m.div
                      key={activeItem.label}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={{ duration: 0.16, ease: easeOut }}
                    >
                      <MegaContent item={activeItem} onClose={closePanel} />
                    </m.div>
                  </AnimatePresence>
                </m.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </Container>

      <AnimatePresence>
        {open ? (
          <m.div
            key="mobile"
            id={panelId}
            className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto bg-chalk-50 shadow-[inset_0_1px_0_var(--hairline)] md:top-[4.25rem] xl:hidden"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12, transition: { duration: 0.16 } }}
            transition={uiSpring}
          >
            <Container>
              <m.nav
                aria-label="Mobile"
                className="flex flex-col gap-1 py-6 pb-28"
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.04, delayChildren: 0.05 } } }}
              >
                {navPrimary.map((item) => (
                  <m.div
                    key={item.href + item.label}
                    variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                    transition={uiSpring}
                  >
                    <MobileGroup item={item} onNavigate={() => setOpen(false)} />
                  </m.div>
                ))}
              </m.nav>
            </Container>
            <div className="fixed inset-x-0 bottom-0 bg-chalk-50 p-4 shadow-[inset_0_1px_0_var(--hairline)]">
              <Button href="/contact" size="lg" className="w-full" onClick={() => setOpen(false)}>
                Book a 30-minute call
              </Button>
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

/** Two bars that fold into an ✕. */
function MenuGlyph({ open }: { open: boolean }) {
  const bar = "absolute left-1/2 top-1/2 h-[1.5px] w-4 -ml-2 rounded-full bg-current";
  return (
    <span aria-hidden className="relative block h-4 w-4">
      <m.span
        className={bar}
        initial={false}
        animate={open ? { y: 0, rotate: 45 } : { y: -3, rotate: 0 }}
        transition={uiSpring}
      />
      <m.span
        className={bar}
        initial={false}
        animate={open ? { y: 0, rotate: -45 } : { y: 3, rotate: 0 }}
        transition={uiSpring}
      />
    </span>
  );
}

function DesktopItem({
  item,
  open,
  highlighted,
  onHover,
  onToggle,
}: {
  item: NavItem;
  open: boolean;
  highlighted: boolean;
  onHover: () => void;
  onToggle: () => void;
}) {
  const pill = highlighted ? (
    <m.span
      layoutId="nav-pill"
      className="absolute inset-0 -z-10 rounded-full bg-frost"
      transition={uiSpring}
      aria-hidden
    />
  ) : null;

  if (!item.children?.length) {
    return (
      <div className="relative isolate" onMouseEnter={onHover}>
        {pill}
        <Link href={item.href} className="nav-link">
          {item.label}
        </Link>
      </div>
    );
  }

  return (
    <div className="relative isolate" onMouseEnter={onHover}>
      {pill}
      <button type="button" className="nav-link" aria-expanded={open} onClick={onToggle}>
        {item.label}
        <m.span
          className="ml-1 inline-block text-[10px] opacity-50"
          aria-hidden
          animate={{ rotate: open ? 180 : 0 }}
          transition={uiSpring}
        >
          ▾
        </m.span>
      </button>
    </div>
  );
}

function MegaContent({ item, onClose }: { item: NavItem; onClose: () => void }) {
  return (
    <>
      <div className="mb-3 flex items-center justify-between pb-3 shadow-[inset_0_-1px_0_var(--hairline)]">
        <p className="tech-label">{item.label}</p>
        <Link
          href={item.href}
          className="text-sm font-medium text-accent no-underline hover:text-white"
          onClick={onClose}
        >
          Overview <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ul className="grid gap-1 sm:grid-cols-2">
        {item.children?.map((child) => (
          <li key={child.href + child.label}>
            <Link
              href={child.href}
              className="block rounded-md px-3 py-2.5 no-underline transition-colors hover:bg-frost"
              onClick={onClose}
            >
              <span className="block text-sm font-medium text-ink-950">{child.label}</span>
              {child.description ? (
                <span className="mt-0.5 block text-xs text-ink-600">{child.description}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function MobileGroup({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const [open, setOpen] = useState(false);
  const hasChildren = Boolean(item.children?.length);

  return (
    <div className="py-1 shadow-[inset_0_-1px_0_var(--hairline)]">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={item.href}
          className="py-3 text-base font-medium text-ink-950 no-underline"
          onClick={onNavigate}
        >
          {item.label}
        </Link>
        {hasChildren ? (
          <button
            type="button"
            className="h-9 w-9 rounded-full font-mono text-ink-700 shadow-hairline"
            aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} ${item.label}`}
            onClick={() => setOpen((v) => !v)}
          >
            <m.span
              className="inline-block"
              aria-hidden
              animate={{ rotate: open ? 45 : 0 }}
              transition={uiSpring}
            >
              +
            </m.span>
          </button>
        ) : null}
      </div>
      <AnimatePresence initial={false}>
        {hasChildren && open ? (
          <m.ul
            key="children"
            className="overflow-hidden pl-1"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: easeOut }}
          >
            {item.children?.map((child) => (
              <li key={child.href + child.label}>
                <Link
                  href={child.href}
                  className="block py-2 text-sm text-ink-600 no-underline hover:text-white"
                  onClick={onNavigate}
                >
                  {child.label}
                </Link>
              </li>
            ))}
            <li aria-hidden className="h-3" />
          </m.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
