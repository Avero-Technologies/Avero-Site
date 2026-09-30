import { notFound } from "next/navigation";
import { PageHero } from "@/components/layout/PageHero";
import { Container, Section } from "@/components/ui/Section";
import { content } from "@/lib/content";
import { absoluteUrl, buildMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { CtaBand } from "@/components/sections/CtaBand";
import { Markdown } from "@/components/ui/Markdown";
import { formatDate } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const articles = await content.getArticles();
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const article = await content.getArticle(slug);
  if (!article) return {};
  return buildMetadata({
    title: article.seo.title,
    description: article.seo.description,
    path: `/insights/${article.slug}`,
    type: "article",
  });
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await content.getArticle(slug);
  if (!article) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.summary,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    author: article.authors.length
      ? article.authors.map((name) => ({ "@type": "Person", name }))
      : [{ "@type": "Organization", name: siteConfig.legalName }],
    mainEntityOfPage: absoluteUrl(`/insights/${article.slug}`),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        label="Insights"
        title={article.title}
        description={article.summary}
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Insights", href: "/insights" },
          { label: article.title },
        ]}
      />
      <Section>
        <Container prose>
          <div className="tech-label flex flex-wrap items-center gap-x-3 gap-y-2 text-ink-600">
            <span className="text-ink-800">{article.category}</span>
            <span aria-hidden>·</span>
            <span>Published {formatDate(article.publishedAt)}</span>
            <span aria-hidden>·</span>
            <span>Updated {formatDate(article.updatedAt)}</span>
            <span aria-hidden>·</span>
            <span>{article.readingTimeMinutes} min</span>
          </div>
          {article.tags.length > 0 ? (
            <ul className="mt-5 flex flex-wrap gap-2">
              {article.tags.map((tag) => (
                <li key={tag} className="badge">
                  {tag}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="hairline-x my-10" aria-hidden />
          <article>
            <Markdown source={article.body} className="text-lg leading-8 text-ink-700" />
          </article>
        </Container>
      </Section>
      <CtaBand />
    </>
  );
}
