import { notFound } from "next/navigation";
import { PageHero } from "@/components/layout/PageHero";
import { Container, Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { content } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const jobs = await content.getJobs();
  return jobs.map((job) => ({ slug: job.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const job = await content.getJob(slug);
  if (!job) return {};
  return buildMetadata({
    title: job.title,
    description:
      job.description.length > 160
        ? `${job.description.slice(0, 157).replace(/\s+\S*$/, "")}…`
        : job.description,
    path: `/careers/${job.slug}`,
  });
}

export default async function JobPage({ params }: Props) {
  const { slug } = await params;
  const job = await content.getJob(slug);
  if (!job) notFound();

  return (
    <>
      <PageHero
        label="Careers"
        title={job.title}
        description={`${job.department} · ${job.seniority} · ${job.locationType}`}
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Careers", href: "/careers" },
          { label: job.title },
        ]}
      />
      <Section>
        <Container prose>
          <p className="text-lg leading-relaxed text-ink-700">{job.description}</p>
          <h2 className="font-display mt-12 text-2xl text-ink-950 md:text-[28px]">
            Responsibilities
          </h2>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-ink-700 marker:text-accent">
            {job.responsibilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <h2 className="font-display mt-12 text-2xl text-ink-950 md:text-[28px]">Requirements</h2>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-ink-700 marker:text-accent">
            {job.requirements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {job.niceToHave.length > 0 ? (
            <>
              <h2 className="font-display mt-12 text-2xl text-ink-950 md:text-[28px]">
                Nice to have
              </h2>
              <ul className="mt-5 list-disc space-y-2 pl-5 text-ink-700 marker:text-accent">
                {job.niceToHave.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          ) : null}
          <h2 className="font-display mt-12 text-2xl text-ink-950 md:text-[28px]">
            Application process
          </h2>
          <p className="mt-5 text-ink-700">{job.applicationProcess}</p>
          <div className="mt-10">
            {job.applyUrl ? (
              <Button href={job.applyUrl}>Apply</Button>
            ) : (
              <Button href={`mailto:${siteConfig.email}`}>Email us about this role</Button>
            )}
          </div>
        </Container>
      </Section>
    </>
  );
}
