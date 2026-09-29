import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { CtaBand } from "@/components/sections/CtaBand";
import { Container, Section } from "@/components/ui/Section";
import { Reveal } from "@/components/visual/Reveal";
import { siteConfig } from "@/lib/site";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "About",
  description:
    "Avero Technologies designs and delivers software, cloud, AI, platform, security, and data systems for production workloads.",
  path: "/about",
});

const principles = [
  {
    t: "Clarify before you build",
    d: "We start with constraints, risk, and success criteria so architecture decisions stay grounded.",
  },
  {
    t: "Secure by default",
    d: "Identity, supply chain, and runtime controls belong in the delivery path, not as a late review.",
  },
  {
    t: "Operate what you ship",
    d: "Observability, ownership, and recovery plans ship with the system, not after the first incident.",
  },
  {
    t: "Depth across disciplines",
    d: "AI, software, cloud, platform, security, and data work as one system instead of disconnected vendors.",
  },
];

const facts = [
  { label: "Focus", value: "Production systems engineering" },
  { label: "Domains", value: "AI, software, cloud, platform, security, data" },
  { label: "Support", value: siteConfig.email },
  { label: "Phone", value: `${siteConfig.phoneDisplay}\n${siteConfig.phoneSecondaryDisplay}` },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        label="Company"
        title="Avero Technologies"
        description="We help organizations design, secure, and operate the systems their products depend on."
        crumbs={[{ label: "Home", href: "/" }, { label: "About" }]}
      />
      <Section>
        <Container>
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <Reveal className="lg:col-span-6" variant="left">
              <p className="eyebrow eyebrow--start">Who we are</p>
              <h2 className="font-display mt-5 text-3xl md:text-[44px] md:leading-[1.16]">
                {siteConfig.tagline}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-700">
                Avero is a technology engineering company. We build software platforms, cloud
                foundations, AI delivery systems, and security controls that stay operable after
                launch.
              </p>
            </Reveal>
            <Reveal className="lg:col-span-6" variant="right">
              <dl className="glass-modal glass-list px-6 md:px-8">
                {facts.map((fact) => (
                  <div
                    key={fact.label}
                    className="grid gap-1 py-5 sm:grid-cols-[7rem_1fr] sm:gap-6"
                  >
                    <dt className="tech-label pt-0.5">{fact.label}</dt>
                    <dd className="whitespace-pre-line text-ink-950">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          <div className="mt-16 grid gap-4 md:grid-cols-2">
            {principles.map((p, i) => (
              <Reveal key={p.t} delay={i * 60}>
                <article className="surface-card h-full p-6">
                  <p className="tech-label">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="font-display mt-3 text-xl font-medium text-ink-950">{p.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">{p.d}</p>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-14">
            <p className="tech-label mb-4">Explore</p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["/engineering", "Engineering", "How we deliver"],
                ["/security", "Security", "Security posture"],
                ["/services", "Services", "What we build"],
                ["/careers", "Careers", "Open roles"],
                ["/contact", "Talk to us", "Ask a question or share an idea"],
              ].map(([href, label, hint]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="surface-card flex items-center justify-between px-5 py-4 no-underline"
                  >
                    <span>
                      <span className="block font-display text-lg font-medium text-ink-950">
                        {label}
                      </span>
                      <span className="text-sm text-ink-600">{hint}</span>
                    </span>
                    <span className="text-accent" aria-hidden>
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        </Container>
      </Section>
      <CtaBand />
    </>
  );
}
