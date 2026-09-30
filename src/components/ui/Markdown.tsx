import { Fragment, type ReactNode } from "react";

/**
 * Renders the Markdown subset used in content bodies:
 * `##`/`###` headings, paragraphs, `-` and `1.` lists, `>` callouts, fenced code blocks,
 * and inline `code` / **bold**. Content is trusted (repo files), and nothing is rendered
 * as raw HTML.
 */

type Block =
  | { kind: "h2" | "h3" | "p" | "quote"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "code"; lang: string; text: string };

function parse(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    const fence = /^```(\w*)/.exec(trimmed);
    if (fence) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1; // closing fence
      blocks.push({ kind: "code", lang: fence[1], text: body.join("\n") });
      continue;
    }

    const heading = /^(#{2,3})\s+(.*)$/.exec(trimmed);
    if (heading) {
      blocks.push({ kind: heading[1].length === 2 ? "h2" : "h3", text: heading[2] });
      i += 1;
      continue;
    }

    const listKind = /^[-*]\s+/.test(trimmed) ? "ul" : /^\d+\.\s+/.test(trimmed) ? "ol" : null;
    if (listKind) {
      const marker = listKind === "ul" ? /^[-*]\s+/ : /^\d+\.\s+/;
      const items: string[] = [];
      while (i < lines.length && marker.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(marker, ""));
        i += 1;
      }
      blocks.push({ kind: listKind, items });
      continue;
    }

    // Paragraphs and callouts run until a blank line or another block starts.
    const isQuote = trimmed.startsWith(">");
    const text: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (!t || /^(#{2,3}\s|```|[-*]\s|\d+\.\s)/.test(t)) break;
      if (isQuote !== t.startsWith(">")) break;
      text.push(isQuote ? t.replace(/^>\s?/, "") : t);
      i += 1;
    }
    blocks.push({ kind: isQuote ? "quote" : "p", text: text.join(" ") });
  }
  return blocks;
}

/** Inline `code` and **bold**. */
function inline(text: string): ReactNode {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1) {
      return (
        <code key={i} className="md-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 3) {
      return (
        <strong key={i} className="font-medium text-ink-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export function Markdown({ source, className = "" }: { source: string; className?: string }) {
  return (
    <div className={`space-y-5 ${className}`.trim()}>
      {parse(source).map((block, i) => {
        switch (block.kind) {
          case "h2":
            return (
              <h2 key={i} className="font-display pt-6 text-2xl text-ink-950 md:text-[28px]">
                {inline(block.text)}
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="font-display pt-2 text-xl text-ink-950">
                {inline(block.text)}
              </h3>
            );
          case "quote":
            return (
              <blockquote
                key={i}
                className="rounded-r-lg bg-frost py-3 pl-5 pr-4 text-ink-800 shadow-[inset_2px_0_0_var(--accent)]"
              >
                {inline(block.text)}
              </blockquote>
            );
          case "code":
            return (
              <pre key={i} className="md-pre" data-lang={block.lang || undefined}>
                <code>{block.text}</code>
              </pre>
            );
          case "ul":
          case "ol": {
            const List = block.kind;
            return (
              <List key={i} className="space-y-2">
                {block.items.map((item, j) => (
                  <li key={j} className="flex gap-3">
                    {block.kind === "ul" ? (
                      <span
                        className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-accent"
                        aria-hidden
                      />
                    ) : (
                      <span
                        className="mt-[0.2em] shrink-0 font-mono text-sm text-ink-400"
                        aria-hidden
                      >
                        {String(j + 1).padStart(2, "0")}
                      </span>
                    )}
                    <span>{inline(item)}</span>
                  </li>
                ))}
              </List>
            );
          }
          default:
            return <p key={i}>{inline(block.text)}</p>;
        }
      })}
    </div>
  );
}
