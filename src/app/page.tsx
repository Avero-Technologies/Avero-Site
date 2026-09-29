import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Container, SectionIntro } from "@/components/ui/Section";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { CountUp } from "@/components/motion/CountUp";
import { HeroGlassCards } from "@/components/visual/HeroGlassCards";
import { LineIcon, type LineIconName } from "@/components/visual/LineIcon";
import { Reveal } from "@/components/visual/Reveal";
import { content } from "@/lib/content";
import { buildMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

export const metadata = buildMetadata({
  title: siteConfig.name,
  description: siteConfig.description,
  path: "/",
});

const pillars: { title: string; body: string; href: string; icon: LineIconName }[] = [
  {
    title: "Build",
    body: "Software, SaaS, and AI systems designed for production traffic.",
    href: "/services",
    icon: "build",
  },
  {
    title: "Secure",
    body: "Identity, cloud posture, and delivery controls baked into the path.",
    href: "/security",
    icon: "shield",
  },
  {
    title: "Operate",
    body: "Platforms, observability, and reliability that survive day two.",
    href: "/services/platform-engineering",
    icon: "pulse",
  },
];

const domains: { label: string; icon: LineIconName; href: string }[] = [
  { label: "Software", icon: "code", href: "/services/software-engineering" },
  { label: "AI Systems", icon: "ai", href: "/services/generative-ai-systems" },
  { label: "Cloud", icon: "cloud", href: "/services/cloud-architecture" },
  { label: "Platform", icon: "platform", href: "/services/platform-engineering" },
  { label: "Security", icon: "shield", href: "/security" },
  { label: "Data", icon: "data", href: "/services/data-engineering" },
];

const capabilities = [
  "AI Systems",
  "Software Engineering",
  "Cloud Architecture",
  "Platform Engineering",
  "DevSecOps",
  "Data Platforms",
  "SRE",
  "Automation",
];

export default async function HomePage() {
  const [services, studies, articles, industries, jobs] = await Promise.all([
    content.getServices(),
    content.getCaseStudies(),
    content.getArticles(),
    content.getIndustries(),
    content.getJobs(),
  ]);

  const featuredServices = [
    "software-engineering",
    "generative-ai-systems",
    "cloud-architecture",
    "platform-engineering",
    "devsecops",
    "data-engineering",
  ]
    .map((slug) => services.find((s) => s.slug === slug))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const allPublished = studies.filter((s) => !s.placeholder);
  const publishedStudies = allPublished.slice(0, 4);
  const latestArticles = articles.slice(0, 4);
  const marqueeItems = [...capabilities, ...capabilities];

  return (
    <>
      <section id="hero" className="spotlight">
        <Container className="pb-20 pt-16 text-center md:pb-28 md:pt-24">
          <div className="stagger-in">
            <p className="eyebrow">Technologies · Production systems</p>
            <p className="font-display text-skywash mt-6 text-[clamp(4.5rem,17vw,11rem)] font-medium leading-[0.95] tracking-[-0.02em] [text-shadow:0_0_40px_rgba(186,207,247,0.15)]">
              Avero
            </p>
            <h1 className="font-display mx-auto mt-6 max-w-2xl text-balance text-2xl text-ink-950 md:text-[28px] md:leading-[1.2]">
              Systems built for production.
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base text-ink-700 md:text-lg">
              Software, cloud, AI, platforms, security, and data engineered for real production
              load.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button href="/contact" size="lg">
                Talk to us
              </Button>
              <Button href="/work" variant="secondary" size="lg">
                See case studies
              </Button>
            </div>
          </div>
          <HeroGlassCards />
        </Container>
      </section>

      <section aria-label="Capabilities" className="py-6">
        <div className="hairline-x" aria-hidden />
        <div className="marquee py-5">
          <div className="marquee__track px-5">
            {marqueeItems.map((item, i) => (
              <span
                key={`${item}-${i}`}
                aria-hidden={i >= capabilities.length || undefined}
                className="whitespace-nowrap font-mono text-[13px] uppercase tracking-[0.1em] text-ink-600"
              >
                {item}
                <span className="ml-12 text-ink-400" aria-hidden="true">
                  ·
                </span>
              </span>
            ))}
          </div>
        </div>
        <div className="hairline-x" aria-hidden />
      </section>

      <section className="py-14 md:py-16">
        <Container>
          <Reveal>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-chalk-200 shadow-glass lg:grid-cols-4">
              {[
                ["20+", "Service offerings across engineering domains"],
                [`${industries.length}`, "Industries we support"],
                [`${allPublished.length}+`, "Published architecture case studies"],
                [jobs.length > 0 ? String(jobs.length) : "Open", "Roles when we are hiring"],
              ].map(([k, v]) => (
                <div key={v} className="flex flex-col bg-chalk-50/95 p-5 md:p-6">
                  <dt className="order-2 mt-3 text-sm text-ink-600">{v}</dt>
                  <dd className="font-display text-skywash order-1 text-3xl md:text-[44px] md:leading-none">
                    <CountUp value={k} />
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </Container>
      </section>

      <section id="method" className="section-y">
        <Container>
          <Reveal>
            <SectionIntro
              eyebrow="How we work"
              title="One engineering rhythm. Three outcomes."
              lead="Immersive delivery across build, secure, and operate — not bolted-on afterthoughts."
            />
          </Reveal>

          <Reveal className="relative mx-auto mt-14 max-w-4xl">
            <span
              aria-hidden
              className="hairline-x absolute left-[8%] right-[8%] top-7 hidden md:block"
            />
            <ol className="grid grid-cols-3 gap-y-8 md:grid-cols-6">
              {domains.map((d) => (
                <li key={d.label} className="relative flex flex-col items-center gap-3">
                  <Link
                    href={d.href}
                    className="group flex flex-col items-center gap-3 no-underline"
                  >
                    <span className="icon-tile bg-chalk-50 transition-colors group-hover:text-white">
                      <LineIcon name={d.icon} />
                    </span>
                    <span className="text-sm text-ink-700 transition-colors group-hover:text-white">
                      {d.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </Reveal>

          <div className="mt-16 grid gap-5 lg:grid-cols-3">
            {pillars.map((pillar, i) => (
              <Reveal key={pillar.title} delay={i * 70}>
                <Link
                  href={pillar.href}
                  className="surface-card group block h-full p-6 no-underline md:p-8"
                >
                  <div className="flex items-center justify-between">
                    <span className="icon-tile h-12 w-12">
                      <LineIcon name={pillar.icon} className="h-5 w-5" />
                    </span>
                    <span className="tech-label text-ink-400">0{i + 1}</span>
                  </div>
                  <h3 className="font-display mt-8 text-[28px] leading-tight text-ink-950">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-ink-600">{pillar.body}</p>
                  <p className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-ink-800 transition-colors group-hover:text-white">
                    Explore
                    <LineIcon
                      name="arrow"
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    />
                  </p>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section id="services" className="section-y">
        <Container>
          <Reveal>
            <SectionIntro
              eyebrow="Services"
              title="What clients engage us for"
              lead="Clear commercial offerings mapped to real engineering domains."
            />
          </Reveal>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredServices.map((service, i) => (
              <Reveal key={service.slug} delay={(i % 3) * 60}>
                <Link
                  href={`/services/${service.slug}`}
                  className="surface-card group flex h-full flex-col p-6 no-underline"
                >
                  <span className="badge self-start">{service.capability}</span>
                  <h3 className="font-display mt-5 text-xl text-ink-950 md:text-2xl">
                    {service.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-600">
                    {service.summary}
                  </p>
                  <p className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-ink-700 transition-colors group-hover:text-white">
                    Open service
                    <LineIcon name="arrow" className="h-4 w-4" />
                  </p>
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 flex justify-center">
            <Button href="/services" variant="secondary">
              All services
            </Button>
          </div>
        </Container>
      </section>

      <section id="industries" className="section-y">
        <Container>
          <Reveal>
            <SectionIntro eyebrow="Industries" title="Where our systems land" />
          </Reveal>
          <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {industries.slice(0, 8).map((industry, i) => (
              <Reveal key={industry.slug} delay={(i % 4) * 55}>
                <Link
                  href={`/industries/${industry.slug}`}
                  className="surface-card block h-full px-5 py-5 no-underline"
                >
                  <h3 className="font-display text-lg text-ink-950">{industry.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-sm text-ink-600">{industry.summary}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section id="work" className="section-y">
        <Container>
          <Reveal>
            <SectionIntro
              eyebrow="Case studies"
              title="Architecture that shipped"
              lead="Anonymized engagements with clear problem, architecture, and outcomes."
            />
          </Reveal>
          <Reveal className="mt-14">
            <ul className="glass-card glass-list mx-auto max-w-4xl overflow-hidden">
              {publishedStudies.map((study, i) => (
                <li key={study.slug}>
                  <Link
                    href={`/work/${study.slug}`}
                    className="link-row group grid gap-3 px-5 py-6 md:grid-cols-[4rem_1fr_auto] md:items-center md:px-8"
                  >
                    <span className="tech-label text-ink-400">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <span className="font-display block text-xl text-ink-950">{study.title}</span>
                      <span className="mt-1 block text-sm text-ink-600">{study.summary}</span>
                    </span>
                    <LineIcon
                      name="arrow"
                      className="hidden h-5 w-5 text-ink-600 transition-all group-hover:translate-x-1 group-hover:text-white md:block"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
          <div className="mt-10 flex justify-center">
            <Button href="/work" variant="secondary">
              View all case studies
            </Button>
          </div>
        </Container>
      </section>

      <section id="company" className="section-y">
        <Container>
          <Reveal>
            <div className="glass-modal spotlight grid gap-10 p-6 md:p-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="eyebrow eyebrow--start">Company</p>
                <h2 className="font-display text-skywash mt-5 text-3xl md:text-[44px] md:leading-[1.16]">
                  Avero Technologies
                </h2>
                <p className="mt-5 max-w-xl text-lg text-ink-700">
                  We build systems across AI, software, cloud, platform, security, and data with
                  secure defaults and operational ownership.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button href="/about" variant="secondary">
                    About us
                  </Button>
                  <Button href="/careers" variant="ghost">
                    Careers
                  </Button>
                </div>
              </div>
              <div className="lg:col-span-5">
                <div className="glass-card p-6">
                  <p className="tech-label">Reach us</p>
                  <ul className="mt-5 space-y-3 text-sm">
                    <li>
                      <a
                        href={`mailto:${siteConfig.email}`}
                        className="text-ink-800 no-underline hover:text-white"
                      >
                        {siteConfig.email}
                      </a>
                    </li>
                    <li>
                      <a
                        href={`tel:${siteConfig.phoneTel}`}
                        className="font-mono text-ink-800 no-underline hover:text-white"
                      >
                        {siteConfig.phoneDisplay}
                      </a>
                    </li>
                    <li>
                      <a
                        href={`tel:${siteConfig.phoneSecondaryTel}`}
                        className="font-mono text-ink-800 no-underline hover:text-white"
                      >
                        {siteConfig.phoneSecondaryDisplay}
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      <section id="insights" className="section-y">
        <Container>
          <Reveal>
            <SectionIntro eyebrow="Insights" title="Notes from the field" />
          </Reveal>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {latestArticles.map((article, i) => (
              <Reveal key={article.slug} delay={(i % 4) * 55}>
                <Link
                  href={`/insights/${article.slug}`}
                  className="surface-card flex h-full flex-col p-5 no-underline"
                >
                  <span className="badge self-start">{article.category}</span>
                  <h3 className="font-display mt-4 text-lg leading-snug text-ink-950">
                    {article.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink-600">{article.summary}</p>
                  <p className="tech-label mt-5 text-ink-400">
                    {article.readingTimeMinutes} min read
                  </p>
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 flex justify-center">
            <Button href="/insights" variant="secondary">
              All insights
            </Button>
          </div>
        </Container>
      </section>

      {jobs.length > 0 ? (
        <section className="section-y">
          <Container>
            <Reveal>
              <SectionIntro eyebrow="Careers" title="Open roles" />
            </Reveal>
            <Reveal className="mt-12">
              <ul className="glass-card glass-list mx-auto max-w-4xl overflow-hidden">
                {jobs.slice(0, 3).map((job) => (
                  <li key={job.slug}>
                    <Link
                      href={`/careers/${job.slug}`}
                      className="link-row flex flex-col gap-1 px-5 py-5 sm:flex-row sm:items-center sm:justify-between md:px-8"
                    >
                      <span>
                        <span className="font-display block text-lg text-ink-950">{job.title}</span>
                        <span className="text-sm text-ink-600">
                          {job.department} · {job.locationType} · {job.employmentType}
                        </span>
                      </span>
                      <span className="text-sm font-medium text-accent">
                        Apply <span aria-hidden="true">→</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
            <div className="mt-10 flex justify-center">
              <Button href="/careers" variant="secondary">
                View careers
              </Button>
            </div>
          </Container>
        </section>
      ) : null}

      <section className="section-y">
        <Container>
          <Reveal variant="fade">
            <div className="glass-modal spotlight grid gap-10 p-6 md:grid-cols-2 md:p-12 lg:p-16">
              <div>
                <p className="eyebrow eyebrow--start">Next step</p>
                <h2 className="font-display text-skywash mt-5 text-3xl md:text-[44px] md:leading-[1.16]">
                  Ready to build something that lasts?
                </h2>
                <p className="mt-4 max-w-md text-ink-700">
                  Send a message and we will reply with a clear next step.
                </p>
                <div className="mt-8">
                  <Button href="/contact" size="lg">
                    Talk to us
                  </Button>
                </div>
              </div>
              <div className="glass-card self-start p-6">
                <p className="tech-label">Newsletter</p>
                <p className="mt-3 text-sm text-ink-600">Engineering notes. No spam.</p>
                <div className="mt-5">
                  <NewsletterForm variant="inline" />
                </div>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
