import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { Container } from "@/components/ui/Section";
import { footerNav, navSecondary, siteConfig } from "@/lib/site";

const linkClass = "no-underline text-ink-700 transition-colors hover:text-white";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative mt-8">
      <div className="hairline-x" aria-hidden />
      <Container className="grid gap-12 py-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Logo inverted markClassName="h-11 w-11" />
          <p className="font-display mt-6 max-w-md text-xl text-ink-950">{siteConfig.tagline}</p>
          <p className="mt-3 max-w-md text-sm text-ink-600">
            Software, cloud, AI, platforms, security, and data engineered for production.
          </p>
          <div className="mt-8 space-y-2 text-sm">
            <a href={`tel:${siteConfig.phoneTel}`} className={`block font-mono ${linkClass}`}>
              {siteConfig.phoneDisplay}
            </a>
            <a
              href={`tel:${siteConfig.phoneSecondaryTel}`}
              className={`block font-mono ${linkClass}`}
            >
              {siteConfig.phoneSecondaryDisplay}
            </a>
            <a href={`mailto:${siteConfig.email}`} className={`block ${linkClass}`}>
              {siteConfig.email}
            </a>
          </div>
        </div>

        <div className="lg:col-span-3">
          <p className="tech-label">Explore</p>
          <ul className="mt-5 grid gap-2.5 text-sm">
            {footerNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-4">
          <p className="tech-label">Newsletter</p>
          <p className="mt-4 text-sm text-ink-600">Engineering notes for builders. No spam.</p>
          <div className="mt-4">
            <NewsletterForm variant="footer" />
          </div>
        </div>
      </Container>

      <Container>
        <div className="flex flex-col gap-4 py-6 text-sm text-ink-600 shadow-[inset_0_1px_0_var(--hairline)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {siteConfig.legalName}
          </p>
          <ul className="flex flex-wrap gap-5">
            {navSecondary
              .filter((item) => !footerNav.some((f) => f.href === item.href))
              .map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </Container>
    </footer>
  );
}
