import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Container, Section, SectionIntro } from "@/components/ui/Section";
import { Reveal } from "@/components/visual/Reveal";
import { content } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";
import { CtaBand } from "@/components/sections/CtaBand";

export const metadata = buildMetadata({
  title: "Industries",
  description:
    "How Avero engineering applies across financial services, healthcare, SaaS, logistics, and more.",
  path: "/industries",
});

export default async function IndustriesPage() {
  const industries = await content.getIndustries();

  return (
    <>
      <PageHero
        label="Industries"
        title="Where we apply systems thinking"
        description="Sector-specific constraints shape architecture. Browse where our engineering shows up in practice."
        crumbs={[{ label: "Home", href: "/" }, { label: "Industries" }]}
      />
      <Section>
        <Container>
          <Reveal>
            <div className="mb-10 grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <SectionIntro
                  align="start"
                  size="md"
                  eyebrow="Context first"
                  title="Industry fit without invented claims"
                  lead="Each industry page describes applicable use cases and related services. Published outcomes appear only in case studies with verified detail."
                />
              </div>
              <div className="lg:col-span-7">
                <ul className="flex flex-wrap gap-2 lg:justify-end">
                  {industries.map((industry) => (
                    <li key={industry.slug}>
                      <Link
                        href={`/industries/${industry.slug}`}
                        className="badge px-3 py-1.5 no-underline hover:text-white"
                      >
                        {industry.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>

          <div className="grid gap-4 sm:grid-cols-2">
            {industries.map((industry, i) => (
              <Reveal key={industry.slug} delay={(i % 4) * 50}>
                <Link
                  href={`/industries/${industry.slug}`}
                  className="surface-card group flex h-full flex-col p-6 no-underline"
                >
                  <p className="tech-label">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="font-display mt-3 text-2xl font-medium text-ink-950 group-hover:text-accent">
                    {industry.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-600">
                    {industry.summary}
                  </p>
                  {industry.useCases?.length ? (
                    <ul className="mt-4 space-y-1 border-t border-chalk-200 pt-4">
                      {industry.useCases.slice(0, 3).map((useCase) => (
                        <li key={useCase} className="text-xs text-ink-500">
                          {useCase}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-4 text-sm font-medium text-accent">
                    View industry <span aria-hidden="true">→</span>
                  </p>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>
      <CtaBand />
    </>
  );
}
