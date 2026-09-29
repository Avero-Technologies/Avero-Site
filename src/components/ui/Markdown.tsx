/**
 * Renders the small Markdown subset used in content bodies:
 * `## headings`, `- list items`, and paragraphs.
 */
export function Markdown({ source, className = "" }: { source: string; className?: string }) {
  const blocks = source.trim().split(/\n\s*\n/);

  return (
    <div className={`space-y-5 ${className}`.trim()}>
      {blocks.map((block, i) => {
        const text = block.trim();
        const heading = /^#{1,6}\s+(.*)$/.exec(text);
        if (heading) {
          return (
            <h2 key={i} className="font-display pt-4 text-2xl text-ink-950">
              {heading[1]}
            </h2>
          );
        }
        const lines = text.split("\n");
        if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
          return (
            <ul key={i} className="space-y-2">
              {lines.map((l) => (
                <li key={l} className="flex gap-3">
                  <span
                    className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-accent"
                    aria-hidden
                  />
                  {l.trim().replace(/^[-*]\s+/, "")}
                </li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{lines.join(" ")}</p>;
      })}
    </div>
  );
}
