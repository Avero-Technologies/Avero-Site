import { notFound } from "next/navigation";
import { PageHero } from "@/components/layout/PageHero";
import { PlaceholderNotice } from "@/components/ui/PlaceholderNotice";
import { CtaBand } from "@/components/sections/CtaBand";
import { Markdown } from "@/components/ui/Markdown";
import { Container, Section, SectionIntro } from "@/components/ui/Section";
import { content } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const studies = await content.getCaseStudies();
  return studies.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const study = await content.getCaseStudy(slug);
  if (!study) return {};
  return buildMetadata({
    title: study.seo.title,
    description: study.seo.description,
    path: `/work/${study.slug}`,
    noIndex: study.placeholder,
  });
}

export default async function CaseStudyPage({ params }: Props) {
  const { slug } = await params;
  const study = await content.getCaseStudy(slug);
  if (!study) notFound();

  return (
    <>
      <PageHero
        label="Case studies"
        title={study.title}
        description={study.summary}
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Case Studies", href: "/work" },
          { label: study.title },
        ]}
      />
      <Section>
        <Container className="max-w-4xl">
          {study.placeholder ? (
            <div className="mb-8">
              <PlaceholderNotice>
                This entry demonstrates case-study structure. It is not a client engagement.
              </PlaceholderNotice>
            </div>
          ) : null}
          <div className="glass-card glass-list overflow-hidden">
            {(
              [
                ["Problem", study.problem],
                ["Context", study.context],
                ["Architecture", study.architecture],
                ["Engineering challenge", study.engineeringChallenge],
                ["Security considerations", study.securityConsiderations],
                ["Implementation", study.implementation],
                ["Results", study.results],
                ["Lessons learned", study.lessonsLearned],
              ] as const
            ).map(([label, value], i) => (
              <div
                key={label}
                className="grid gap-2 px-6 py-6 md:grid-cols-[14rem_1fr] md:gap-8 md:px-8"
              >
                <div>
                  <span className="tech-label block text-ink-400">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h2 className="font-display mt-1 text-xl text-ink-950">{label}</h2>
                </div>
                <p className="leading-relaxed text-ink-700 md:pt-5">{value}</p>
              </div>
            ))}
            {study.technology.length > 0 ? (
              <div className="grid gap-3 px-6 py-6 md:grid-cols-[14rem_1fr] md:gap-8 md:px-8">
                <div>
                  <span className="tech-label block text-ink-400">09</span>
                  <h2 className="font-display mt-1 text-xl text-ink-950">Technology</h2>
                </div>
                <div className="md:pt-5">
                  <ul className="flex flex-wrap gap-2">
                    {study.technology.map((item) => (
                      <li key={item} className="badge px-3 py-1 text-sm">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        </Container>
        {study.body ? (
          <Container prose className="mt-20">
            <SectionIntro
              align="start"
              eyebrow="Engagement write-up"
              title="How it came together"
            />
            <div className="hairline-x my-10" aria-hidden />
            <Markdown source={study.body} className="text-lg leading-8 text-ink-700" />
          </Container>
        ) : null}
      </Section>
      <CtaBand />
    </>
  );
}
