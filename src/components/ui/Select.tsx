"use client";

import { AnimatePresence, m } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { uiSpring } from "@/components/motion/transitions";

export type SelectOption = { readonly value: string; readonly label: string };

type SelectProps = {
  id: string;
  name: string;
  /** id of the visible <label>; gives the combobox its accessible name. */
  labelId: string;
  options: readonly SelectOption[];
  placeholder: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
};

/**
 * Themed replacement for a native <select>, whose open list is drawn by the OS and
 * cannot be styled. Follows the WAI-ARIA "select-only combobox" pattern: focus stays on
 * the trigger, options are announced via aria-activedescendant, and a hidden input
 * carries the value into the form's FormData.
 */
export function Select({
  id,
  name,
  labelId,
  options,
  placeholder,
  value,
  defaultValue = "",
  onChange,
  invalid = false,
  describedBy,
}: SelectProps) {
  const listId = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: "", timer: 0 });

  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = options[selectedIndex];

  function commit(index: number) {
    const option = options[index];
    if (!option) return;
    if (value === undefined) setInner(option.value);
    onChange?.(option.value);
    setOpen(false);
  }

  function openList() {
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [open]);

  // Keep the active option in view while navigating long lists.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const last = options.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => Math.min(last, i + 1));
        return;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        return;
      case "Home":
        e.preventDefault();
        setActive(0);
        return;
      case "End":
        e.preventDefault();
        setActive(last);
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        commit(active);
        return;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        return;
      case "Tab":
        commit(active);
        return;
    }
    // Type-to-jump, like a native select.
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const t = typeahead.current;
      window.clearTimeout(t.timer);
      t.text += e.key.toLowerCase();
      t.timer = window.setTimeout(() => (t.text = ""), 600);
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (hit >= 0) setActive(hit);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={current} />
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${labelId} ${id}`}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`field flex items-center justify-between gap-3 text-left ${invalid ? "bg-danger/[0.06]" : ""}`}
      >
        <span className={selected ? "text-white" : "text-ink-700/60"}>
          {selected?.label ?? placeholder}
        </span>
        <m.svg
          viewBox="0 0 16 16"
          className="h-4 w-4 shrink-0 text-ink-600"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          animate={{ rotate: open ? 180 : 0 }}
          transition={uiSpring}
        >
          <path d="m4 6 4 4 4-4" />
        </m.svg>
      </button>

      <AnimatePresence>
        {open ? (
          <m.ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            className="select-popover absolute inset-x-0 top-full z-30 mt-2 max-h-[min(26rem,60vh)] overflow-y-auto p-1.5"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.12 } }}
            transition={uiSpring}
            style={{ transformOrigin: "top center" }}
          >
            {options.map((option, i) => {
              const isSelected = option.value === current;
              const isActive = i === active;
              return (
                <li
                  key={option.value}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  onPointerMove={() => setActive(i)}
                  // mousedown would blur the trigger before click lands
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => commit(i)}
                  className={`relative flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                    isSelected ? "text-white" : "text-ink-700"
                  } ${isActive ? "bg-frost" : ""}`}
                >
                  {option.label}
                  {isSelected ? (
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4 shrink-0 text-accent"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d="m3.5 8.5 3 3 6-7" />
                    </svg>
                  ) : null}
                </li>
              );
            })}
          </m.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
