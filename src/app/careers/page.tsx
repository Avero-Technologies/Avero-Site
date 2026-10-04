import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/Button";
import { Container, Section, SectionIntro } from "@/components/ui/Section";
import { Reveal } from "@/components/visual/Reveal";
import { content } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

export const metadata = buildMetadata({
  title: "Careers",
  description: "Careers at Avero Technologies. Open engineering roles and how we hire.",
  path: "/careers",
});

export default async function CareersPage() {
  const jobs = await content.getJobs();

  return (
    <>
      <PageHero
        label="Careers"
        title="Build systems with us"
        description="We hire engineers who care about architecture, security defaults, and operable delivery."
        crumbs={[{ label: "Home", href: "/" }, { label: "Careers" }]}
      />
      <Section>
        <Container>
          <div className="grid gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-5" variant="left">
              <SectionIntro
                align="start"
                size="md"
                eyebrow="Culture"
                title="Precise communication. Secure defaults. Ownership after launch."
              />
              <ol className="mt-8 space-y-4">
                {[
                  "Role review and application",
                  "Technical conversation",
                  "Systems and security discussion",
                  "Team fit and offer",
                ].map((step, i) => (
                  <li key={step} className="flex gap-3 text-sm text-ink-700">
                    <span className="tech-label shrink-0">{String(i + 1).padStart(2, "0")}</span>
                    {step}
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-sm text-ink-600">
                Questions:{" "}
                <a
                  href={`mailto:${siteConfig.email}`}
                  className="font-medium text-accent no-underline"
                >
                  {siteConfig.email}
                </a>
              </p>
            </Reveal>

            <Reveal className="lg:col-span-7" variant="right">
              <div className="overflow-hidden glass-card">
                <div className="px-5 py-4 shadow-[inset_0_-1px_0_var(--hairline)]">
                  <p className="tech-label">Open positions</p>
                </div>
                {jobs.length === 0 ? (
                  <div className="p-6 text-sm text-ink-600">
                    No open roles right now. Email{" "}
                    <a
                      href={`mailto:${siteConfig.email}`}
                      className="font-medium text-accent no-underline"
                    >
                      {siteConfig.email}
                    </a>{" "}
                    if you want to introduce yourself.
                  </div>
                ) : (
                  <ul className="glass-list">
                    {jobs.map((job) => (
                      <li key={job.slug}>
                        <Link href={`/careers/${job.slug}`} className="link-row px-5 py-5">
                          <p className="font-display text-xl font-medium text-ink-950">
                            {job.title}
                          </p>
                          <p className="mt-1 text-sm text-ink-600">
                            {job.department}
                            {" · "}
                            {job.locationType}
                            {" · "}
                            {job.employmentType}
                          </p>
                          <p className="mt-2 line-clamp-2 text-sm text-ink-500">
                            {job.description}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="mt-6">
                <Button href={`mailto:${siteConfig.email}`} variant="secondary">
                  Email us
                </Button>
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>
    </>
  );
}
