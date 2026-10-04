import { PageHero } from "@/components/layout/PageHero";
import { ContactForm } from "@/components/forms/ContactForm";
import { Container, Section, SectionIntro } from "@/components/ui/Section";
import { Reveal } from "@/components/visual/Reveal";
import { siteConfig } from "@/lib/site";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Book a 30-minute call",
  description:
    "Book a 30-minute call with Avero Technologies. Tell us your company size, problem, and timeline.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <PageHero
        label="Book a call"
        title="Book a 30-minute call"
        description="Thirty minutes with an engineer on your system: what is in the way and what we would do about it."
        crumbs={[{ label: "Home", href: "/" }, { label: "Book a call" }]}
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
                </dl>
              </div>
              <div className="glass-card p-6">
                <p className="tech-label">Good to know</p>
                <ul className="mt-4 space-y-3 text-sm text-ink-600">
                  <li>We reply with call times, usually within one business day.</li>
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
                  title="Request your call"
                  lead="Three questions, then we reply with times."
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
