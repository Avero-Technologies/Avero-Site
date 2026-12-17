import { NextResponse, type NextRequest } from "next/server";
import { clientIp, rateLimit } from "@/lib/contact/rate-limit";

const MAX_API_BODY_BYTES = 16 * 1024;

/**
 * Per-IP ceiling on every page, API, and image request. This blunts a single noisy client
 * or scraper; a distributed flood has to be stopped upstream (CDN or reverse proxy), before
 * it reaches this process.
 */
export function middleware(request: NextRequest) {
  // ponytail: trusts Content-Length; a chunked upload without it is not caught here.
  if (
    request.nextUrl.pathname.startsWith("/api/") &&
    Number(request.headers.get("content-length") ?? 0) > MAX_API_BODY_BYTES
  ) {
    return new NextResponse("Request body too large", { status: 413 });
  }

  const limit = rateLimit(
    `global:${clientIp(request.headers)}`,
    Number(process.env.RATE_LIMIT_MAX ?? 300),
    Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000),
  );
  if (!limit.ok) {
    return new NextResponse("Too many requests. Please slow down and try again shortly.", {
      status: 429,
      headers: { "Retry-After": String(limit.retryAfterSec ?? 60) },
    });
  }

  return NextResponse.next();
}

// Hashed static assets are cheap and cacheable; health probes must never be throttled.
export const config = {
  // Static files (site assets, art, fonts, sitemap) skip the middleware entirely.
  matcher: ["/((?!_next/static|assets/|brand/|health|ready|.*\.(?:css|js|svg|png|jpg|jpeg|webp|ico|txt|xml|woff2?)$).*)"],
};
