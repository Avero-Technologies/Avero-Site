import type { Metadata } from "next";
import { siteConfig } from "@/lib/site";
import type { Service } from "@/types/content";

type BuildMetaInput = {
  title: string;
  description: string;
  path?: string;
  type?: "website" | "article";
  noIndex?: boolean;
};

export function absoluteUrl(path = "/"): string {
  const base = siteConfig.url.replace(/\/$/, "");
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function buildMetadata({
  title,
  description,
  path = "/",
  type = "website",
  noIndex = false,
}: BuildMetaInput): Metadata {
  const url = absoluteUrl(path);
  const fullTitle =
    title === siteConfig.name
      ? `${siteConfig.name} | ${siteConfig.tagline}`
      : title.startsWith(siteConfig.name)
        ? title
        : `${title} | ${siteConfig.name}`;

  return {
    title: fullTitle,
    description,
    metadataBase: new URL(siteConfig.url),
    alternates: { canonical: url },
    robots: noIndex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: siteConfig.legalName,
      locale: siteConfig.locale,
      type,
      // Pages that set openGraph drop the root file-based image, so name it explicitly.
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/opengraph-image"],
    },
  };
}

const organizationId = absoluteUrl("/#organization");

/** Site-wide graph: the Organization and the WebSite it publishes. */
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: siteConfig.legalName,
        alternateName: siteConfig.name,
        url: siteConfig.url,
        logo: absoluteUrl("/brand/avero-logo-primary.png"),
        slogan: siteConfig.tagline,
        description: siteConfig.description,
        email: siteConfig.email,
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "sales",
          email: siteConfig.email,
          url: absoluteUrl("/contact"),
          availableLanguage: "English",
        },
        knowsAbout: [
          "Software engineering",
          "Generative AI",
          "Cloud architecture",
          "Platform engineering",
          "DevSecOps",
          "Product and UI/UX design",
        ],
      },
      {
        "@type": "WebSite",
        "@id": absoluteUrl("/#website"),
        url: siteConfig.url,
        name: siteConfig.legalName,
        publisher: { "@id": organizationId },
      },
    ],
  };
}

export function serviceJsonLd(service: Service) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.title,
    serviceType: service.seo.title,
    description: service.seo.description,
    url: absoluteUrl(`/services/${service.slug}`),
    provider: { "@id": organizationId },
  };
}

/** Crumbs without an href (the current page) resolve to `currentPath`. */
export function breadcrumbJsonLd(crumbs: { label: string; href?: string }[], currentPath: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.label,
      item: absoluteUrl(crumb.href ?? currentPath),
    })),
  };
}
