import Link from "next/link";
import { Container } from "@/components/ui/Section";

type Crumb = { label: string; href?: string };

type PageHeroProps = {
  title: string;
  description?: string;
  crumbs?: Crumb[];
  label?: string;
};

export function PageHero({ title, description, crumbs, label }: PageHeroProps) {
  return (
    <section className="spotlight">
      <Container className="pb-12 pt-14 text-center md:pb-16 md:pt-20">
        <div className="stagger-in mx-auto max-w-3xl">
          {crumbs?.length ? (
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center justify-center gap-2 text-sm text-ink-600">
                {crumbs.map((c, i) => (
                  <li key={`${c.label}-${i}`} className="flex items-center gap-2">
                    {i > 0 ? (
                      <span aria-hidden="true" className="text-ink-400">
                        /
                      </span>
                    ) : null}
                    {c.href ? (
                      <Link
                        href={c.href}
                        className="no-underline transition-colors hover:text-white"
                      >
                        {c.label}
                      </Link>
                    ) : (
                      <span className="line-clamp-1 max-w-[16rem] text-ink-800" aria-current="page">
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          {label ? <p className="eyebrow mt-10">{label}</p> : null}
          <h1 className="font-display text-skywash mt-5 text-balance text-4xl leading-[1.12] md:text-5xl lg:text-[3.5rem]">
            {title}
          </h1>
          {description ? (
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-700 md:text-lg">
              {description}
            </p>
          ) : null}
        </div>
      </Container>
      <div className="hairline-x" aria-hidden />
    </section>
  );
}
