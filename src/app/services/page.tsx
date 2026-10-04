import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/Button";
import { Container, Section, SectionIntro } from "@/components/ui/Section";
import { Reveal } from "@/components/visual/Reveal";
import { content } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";
import { CtaBand } from "@/components/sections/CtaBand";

export const metadata = buildMetadata({
  title: "Services",
  description:
    "Engineering services from Avero Technologies across software, AI, cloud, platform, security, and design.",
  path: "/services",
});

export default async function ServicesPage() {
  const [services, capabilities] = await Promise.all([
    content.getServices(),
    content.getCapabilities(),
  ]);

  return (
    <>
      <PageHero
        label="Services"
        title="Engineering services"
        description="Start with a clear conversation. We clarify outcomes and constraints before proposing architecture or timeline."
        crumbs={[{ label: "Home", href: "/" }, { label: "Services" }]}
      />
      <Section>
        <Container className="space-y-14">
          <Reveal>
            <div className="flex flex-col gap-4 glass-card p-6 md:flex-row md:items-center md:justify-between md:p-8">
              <div>
                <p className="tech-label">Getting started</p>
                <p className="mt-2 max-w-2xl text-ink-700">
                  Tell us what you need. We clarify outcomes, constraints, and the first delivery
                  slice before proposing architecture or timeline.
                </p>
              </div>
              <Button href="/contact">Book a 30-minute call</Button>
            </div>
          </Reveal>

          {capabilities.map((cap, capIndex) => {
            const group = services.filter((s) => s.capability === cap.id);
            if (group.length === 0) return null;
            return (
              <Reveal key={cap.id} delay={capIndex * 40}>
                <div>
                  <div className="mb-5 flex flex-col gap-3 pb-5 shadow-[inset_0_-1px_0_var(--hairline)] sm:flex-row sm:items-end sm:justify-between">
                    <SectionIntro
                      align="start"
                      size="md"
                      eyebrow={cap.name}
                      title={`${cap.shortName} services`}
                      lead={cap.summary}
                    />
                    <Link
                      href={`/capabilities/${cap.slug}`}
                      className="text-sm font-medium text-accent no-underline"
                    >
                      Capability overview <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {group.map((service) => (
                      <Link
                        key={service.slug}
                        href={`/services/${service.slug}`}
                        className="surface-card group block p-5 no-underline"
                      >
                        <h3 className="font-display text-lg font-medium text-ink-950 group-hover:text-accent">
                          {service.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-600">
                          {service.summary}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </Container>
      </Section>
      <CtaBand />
    </>
  );
}
