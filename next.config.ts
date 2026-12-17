import type { NextConfig } from "next";

// React's dev tooling needs eval; production keeps the strict policy.
const devEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net${devEval}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      "connect-src 'self' https://cdn.jsdelivr.net",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async redirects() {
    return [
      // Section hubs live at <section>/index.html; their relative links need that exact path.
      { source: "/:section(services|solutions|industries|insights)", destination: "/:section/index.html", permanent: false },
      // Pages retired in the 2026 redesign.
      { source: "/capabilities/:path*", destination: "/services", permanent: true },
      { source: "/work/:path*", destination: "/solutions", permanent: true },
      { source: "/case-studies/:path*", destination: "/solutions", permanent: true },
      { source: "/engineering", destination: "/about", permanent: true },
      { source: "/technology", destination: "/services", permanent: true },
      { source: "/trust", destination: "/security", permanent: true },
      { source: "/terms", destination: "/privacy", permanent: true },
      { source: "/cookies", destination: "/privacy", permanent: true },
      { source: "/about/:path+", destination: "/about", permanent: true },
      { source: "/careers/:path+", destination: "/careers", permanent: true },
      { source: "/services/data-engineering", destination: "/services", permanent: true },
      { source: "/services/data-platforms", destination: "/services", permanent: true },
    ];
  },
  async rewrites() {
    // The site is static HTML in public/. Map clean URLs onto those files.
    return {
      beforeFiles: [{ source: "/", destination: "/index.html" }],
      afterFiles: [],
      fallback: [
        { source: "/:section(services|solutions|industries|insights)/:slug", destination: "/:section/:slug.html" },
        { source: "/:page(about|contact|careers|security|privacy)", destination: "/:page.html" },
        // Anything else that matched no file or route: the site's own 404 page, with a 404 status.
        { source: "/:path*", destination: "/not-found-page" },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Versioned (?v=) site assets and content-hashed art files: cache for a year.
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
