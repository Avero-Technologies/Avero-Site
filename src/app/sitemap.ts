import type { MetadataRoute } from "next";
import { content } from "@/lib/content";
import { absoluteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    "/",
    "/about",
    "/capabilities",
    "/services",
    "/technology",
    "/solutions",
    "/industries",
    "/engineering",
    "/security",
    "/work",
    "/insights",
    "/careers",
    "/contact",
    "/privacy",
    "/terms",
    "/cookies",
  ];

  const [capabilities, services, solutions, industries, studies, articles, jobs] =
    await Promise.all([
      content.getCapabilities(),
      content.getServices(),
      content.getSolutions(),
      content.getIndustries(),
      content.getCaseStudies(),
      content.getArticles(),
      content.getJobs(),
    ]);

  const publishedStudies = studies.filter((s) => !s.placeholder);

  // Real dates where the content has them; undefined lets crawlers fall back to their own.
  const dynamicRoutes: [string, string?][] = [
    ...capabilities.map((c): [string] => [`/capabilities/${c.slug}`]),
    ...services.map((s): [string] => [`/services/${s.slug}`]),
    ...solutions.map((s): [string] => [`/solutions/${s.slug}`]),
    ...industries.map((i): [string] => [`/industries/${i.slug}`]),
    ...publishedStudies.map((s): [string] => [`/work/${s.slug}`]),
    ...articles.map((a): [string, string] => [`/insights/${a.slug}`, a.updatedAt]),
    ...jobs.map((j): [string, string] => [`/careers/${j.slug}`, j.publishedAt]),
  ];

  return [...staticRoutes.map((path): [string] => [path]), ...dynamicRoutes].map(
    ([path, modified]) => ({
      url: absoluteUrl(path),
      lastModified: modified ? new Date(modified) : undefined,
      changeFrequency: path === "/" ? "weekly" : "monthly",
      priority: path === "/" ? 1 : 0.7,
    }),
  );
}
