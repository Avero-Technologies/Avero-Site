/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Select } from "@/components/ui/Select";

const options = [
  { value: "ai", label: "AI / Intelligent systems" },
  { value: "cloud", label: "Cloud" },
  { value: "data", label: "Data engineering" },
] as const;

function renderSelect() {
  render(
    <form data-testid="form">
      <span id="area-label">Area</span>
      <Select
        id="area"
        name="area"
        labelId="area-label"
        placeholder="Select an area"
        options={options}
      />
    </form>,
  );
  return screen.getByRole("combobox", { name: /Area/ });
}

describe("Select", () => {
  it("opens, navigates with the keyboard, and submits the chosen value", async () => {
    const user = userEvent.setup();
    const combo = renderSelect();
    expect(combo).toHaveAttribute("aria-expanded", "false");

    combo.focus();
    await user.keyboard("{ArrowDown}");
    expect(combo).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("option")).toHaveLength(3);

    await user.keyboard("{ArrowDown}{Enter}");
    expect(combo).toHaveAttribute("aria-expanded", "false");
    expect(combo).toHaveTextContent("Cloud");

    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("area")).toBe("cloud");
  });

  it("jumps by typed characters and closes on Escape without changing the value", async () => {
    const user = userEvent.setup();
    const combo = renderSelect();
    combo.focus();
    await user.keyboard("{ArrowDown}d");
    expect(combo.getAttribute("aria-activedescendant")).toMatch(/-2$/);
    await user.keyboard("{Escape}");
    expect(combo).toHaveAttribute("aria-expanded", "false");
    expect(combo).toHaveTextContent("Select an area");
  });
});
