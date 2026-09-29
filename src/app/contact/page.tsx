import { PageHero } from "@/components/layout/PageHero";
import { ContactForm } from "@/components/forms/ContactForm";
import { Container, Section, SectionIntro } from "@/components/ui/Section";
import { Reveal } from "@/components/visual/Reveal";
import { siteConfig } from "@/lib/site";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Talk to us",
  description:
    "Reach Avero Technologies with a question or project discussion. We reply with a clear next step.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <PageHero
        label="Talk to us"
        title="Get in touch"
        description="Questions, ideas, and project context are all welcome. We reply with a clear next step."
        crumbs={[{ label: "Home", href: "/" }, { label: "Talk to us" }]}
      />
      <Section>
        <Container>
          <div className="grid gap-8 lg:grid-cols-12">
            <Reveal className="space-y-4 lg:col-span-4" variant="left">
              <div className="glass-card p-6">
                <p className="tech-label">Other ways to reach us</p>
                <dl className="mt-5 space-y-5">
                  <div>
                    <dt className="tech-label text-ink-400">Email</dt>
                    <dd className="mt-1">
                      <a
                        href={`mailto:${siteConfig.email}`}
                        className="break-all text-base font-medium text-ink-950 no-underline hover:text-accent"
                      >
                        {siteConfig.email}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="tech-label text-ink-400">Phone</dt>
                    <dd className="mt-1 space-y-1">
                      <a
                        href={`tel:${siteConfig.phoneTel}`}
                        className="block font-mono text-base font-medium text-ink-950 no-underline hover:text-accent"
                      >
                        {siteConfig.phoneDisplay}
                      </a>
                      <a
                        href={`tel:${siteConfig.phoneSecondaryTel}`}
                        className="block font-mono text-base font-medium text-ink-950 no-underline hover:text-accent"
                      >
                        {siteConfig.phoneSecondaryDisplay}
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="glass-card p-6">
                <p className="tech-label">Good to know</p>
                <ul className="mt-4 space-y-3 text-sm text-ink-600">
                  <li>General questions are welcome, not only project briefs.</li>
                  <li>Use a work email when possible.</li>
                  <li>Do not include secrets or credentials.</li>
                </ul>
              </div>
            </Reveal>
            <Reveal className="lg:col-span-8" variant="right">
              <div className="glass-card p-5 md:p-8">
                <SectionIntro
                  align="start"
                  size="md"
                  title="Send us a message"
                  lead="Choose general inquiry or project discussion, whichever fits."
                  className="mb-8"
                />
                <ContactForm />
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>
    </>
  );
}
