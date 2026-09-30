/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Markdown } from "@/components/ui/Markdown";

const source = `Opening paragraph with \`inline code\` and **bold text**.

## Section heading

### Sub heading

- first bullet
- second bullet

1. step one
2. step two

> A key takeaway.

\`\`\`yaml
permissions:

  id-token: write
\`\`\`

Closing paragraph.`;

describe("Markdown", () => {
  it("renders the supported subset as real elements", () => {
    const { container } = render(<Markdown source={source} />);

    expect(screen.getByRole("heading", { level: 2, name: "Section heading" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Sub heading" })).toBeInTheDocument();
    expect(container.querySelector("ul")?.children).toHaveLength(2);
    expect(container.querySelector("ol")?.children).toHaveLength(2);
    expect(container.querySelector("blockquote")).toHaveTextContent("A key takeaway.");
    expect(screen.getByText("inline code").tagName).toBe("CODE");
    expect(screen.getByText("bold text").tagName).toBe("STRONG");
    // Blank lines inside a fence stay inside the code block.
    const pre = container.querySelector("pre");
    expect(pre).toHaveAttribute("data-lang", "yaml");
    expect(pre?.textContent).toBe("permissions:\n\n  id-token: write");
    expect(screen.getByText("Closing paragraph.")).toBeInTheDocument();
    expect(container.textContent).not.toContain("##");
  });
});
