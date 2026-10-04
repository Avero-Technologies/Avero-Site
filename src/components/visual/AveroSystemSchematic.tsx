"use client";

import { m } from "motion/react";
import { useEffect, useId, useState } from "react";
import { uiSpring } from "@/components/motion/transitions";
import { capabilityNodes } from "@/lib/site";

export type NodeId = (typeof capabilityNodes)[number]["id"];

const positions: Record<NodeId, { x: number; y: number }> = {
  ai: { x: 180, y: 42 },
  engineering: { x: 300, y: 88 },
  cloud: { x: 332, y: 180 },
  platform: { x: 268, y: 268 },
  security: { x: 150, y: 300 },
  design: { x: 48, y: 248 },
  labs: { x: 52, y: 108 },
};

const core = { x: 168, y: 168 };
const VIEW_W = 360;
const VIEW_H = 330;
const monoText = { fontFamily: "var(--font-mono), monospace" } as const;

/**
 * Capability map. The SVG is a pointer-only visual; the button row below it is the
 * accessible control (one tab stop per domain).
 */
export function AveroSystemSchematic({
  activeId,
  onSelect,
}: {
  activeId: NodeId;
  onSelect: (id: NodeId) => void;
}) {
  const titleId = useId();
  const [animateIn, setAnimateIn] = useState(false);
  const [hoverId, setHoverId] = useState<NodeId | null>(null);
  const focusId = hoverId ?? activeId;
  const focusCode = capabilityNodes.find((n) => n.id === focusId)?.code;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.requestAnimationFrame(() => setAnimateIn(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const hoverProps = (id: NodeId) => ({
    onPointerEnter: () => setHoverId(id),
    onPointerLeave: () => setHoverId((current) => (current === id ? null : current)),
  });

  return (
    <div>
      <figure
        className={`diagram-frame diagram-substrate overflow-hidden ${animateIn ? "schematic-init" : ""}`}
        aria-labelledby={titleId}
      >
        <div className="flex items-center justify-between gap-3 px-3 py-2.5 shadow-[inset_0_-1px_0_var(--hairline)]">
          <p id={titleId} className="tech-label text-ink-600">
            Avero system map
          </p>
          <p className="tech-label shrink-0 text-ink-800">Focus · {focusCode}</p>
        </div>

        <div className="relative w-full" style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }}>
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden
          >
            <line
              x1="24"
              y1="168"
              x2="336"
              y2="168"
              stroke="var(--grid-line-strong)"
              strokeWidth="1"
            />
            <line
              x1="168"
              y1="24"
              x2="168"
              y2="306"
              stroke="var(--grid-line-strong)"
              strokeWidth="1"
            />

            {capabilityNodes.map((node, index) => {
              const p = positions[node.id];
              const isSelected = activeId === node.id;
              const isHovered = hoverId === node.id;
              return (
                <g key={`path-${node.id}`}>
                  <line
                    className="sch-path"
                    style={{
                      animationDelay: `${100 + index * 40}ms`,
                      transition: "stroke 160ms ease, stroke-width 160ms ease",
                    }}
                    x1={core.x}
                    y1={core.y}
                    x2={p.x}
                    y2={p.y}
                    stroke={
                      isSelected
                        ? "var(--accent)"
                        : isHovered || node.research
                          ? "var(--arc)"
                          : "var(--schematic-link)"
                    }
                    strokeWidth={isSelected ? 2.2 : isHovered ? 1.7 : 1.15}
                    strokeDasharray={node.research ? "5 4" : undefined}
                    opacity={isSelected || isHovered ? 1 : 0.45}
                  />
                  {isSelected ? (
                    <circle r="2.6" fill="var(--accent)">
                      <animateMotion
                        dur="1.5s"
                        repeatCount="indefinite"
                        path={`M ${core.x} ${core.y} L ${p.x} ${p.y}`}
                      />
                    </circle>
                  ) : null}
                </g>
              );
            })}

            <g className="sch-core">
              <circle
                cx={core.x}
                cy={core.y}
                r="36"
                fill="var(--canvas)"
                stroke="var(--ink-950)"
                strokeWidth="1.3"
              />
              <circle
                cx={core.x}
                cy={core.y}
                r="24"
                fill="none"
                stroke="var(--accent)"
                strokeOpacity="0.35"
                strokeWidth="1"
              />
              <circle cx={core.x} cy={core.y} r="7" fill="var(--accent)" />
              <text
                x={core.x}
                y={core.y + 50}
                textAnchor="middle"
                fill="var(--ink-800)"
                style={{ ...monoText, fontSize: "9px", letterSpacing: "0.14em" }}
              >
                CORE
              </text>
            </g>

            {capabilityNodes.map((node, index) => {
              const p = positions[node.id];
              const isSelected = activeId === node.id;
              const isHovered = hoverId === node.id;
              const lit = isSelected || isHovered;
              const r = isSelected ? 13 : isHovered ? 11 : 9;

              return (
                <g
                  key={node.id}
                  className="sch-node"
                  style={{ animationDelay: `${160 + index * 40}ms` }}
                >
                  {lit ? (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={r + 7}
                      fill="none"
                      stroke={isSelected ? "var(--accent)" : "var(--arc)"}
                      strokeOpacity="0.35"
                      strokeWidth="1"
                    />
                  ) : null}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={r}
                    fill={isSelected ? "var(--accent)" : "var(--canvas)"}
                    stroke={
                      isSelected
                        ? "var(--accent)"
                        : isHovered || node.research
                          ? "var(--arc)"
                          : "var(--ink-950)"
                    }
                    strokeWidth={lit ? 1.6 : 1.25}
                    strokeDasharray={node.research && !isSelected ? "3 2" : undefined}
                    style={{ transition: "r 140ms ease, fill 140ms ease, stroke 140ms ease" }}
                  />
                  <text
                    x={p.x}
                    y={p.y - 20}
                    textAnchor="middle"
                    fill={lit ? "var(--accent)" : "var(--ink-600)"}
                    style={{
                      ...monoText,
                      fontSize: "10px",
                      letterSpacing: "0.1em",
                      transition: "fill 140ms ease",
                    }}
                  >
                    {node.code}
                  </text>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="26"
                    fill="transparent"
                    className="schematic-hit"
                    onClick={() => onSelect(node.id)}
                    {...hoverProps(node.id)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </figure>

      <ul
        className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7"
        aria-label="Capability domains"
      >
        {capabilityNodes.map((node) => {
          const isSelected = activeId === node.id;
          const isHovered = hoverId === node.id;
          return (
            <li key={node.id}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(node.id)}
                onFocus={() => setHoverId(node.id)}
                onBlur={() => setHoverId((current) => (current === node.id ? null : current))}
                {...hoverProps(node.id)}
                className={[
                  "schematic-control relative isolate w-full border px-2.5 py-2.5 text-left",
                  isHovered && !isSelected ? "is-hovered" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {isSelected ? (
                  <m.span
                    layoutId="schematic-selected"
                    className="absolute inset-0 -z-10 rounded-[10px] bg-frost-hover shadow-hairline-strong"
                    transition={uiSpring}
                    aria-hidden
                  />
                ) : null}
                <span className="tech-label block" aria-hidden>
                  {node.code}
                </span>
                <span className="mt-1 block text-xs font-medium text-ink-950">{node.tabLabel}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
