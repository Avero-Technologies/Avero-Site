import { readFile } from "node:fs/promises";
import path from "node:path";

// Unknown URLs are rewritten here (see the last fallback rewrite in next.config.ts), so visitors get the
// site's own 404 page with a real 404 status instead of the framework default.
export const dynamic = "force-dynamic";

const FALLBACK =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page not found | Avero Technologies</title><meta name="robots" content="noindex"></head><body><h1>Page not found</h1><p><a href="/">Back to the homepage</a></p></body></html>';

let cached: string | null = null;

async function notFoundHtml(): Promise<string> {
  if (cached === null) {
    try {
      cached = await readFile(path.join(process.cwd(), "public", "404.html"), "utf8");
    } catch {
      cached = FALLBACK;
    }
  }
  return cached;
}

function respond(body: string | null) {
  return new Response(body, {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET() {
  return respond(await notFoundHtml());
}

export async function HEAD() {
  return respond(null);
}
