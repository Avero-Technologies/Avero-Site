import { type ReactNode } from "react";

type ContainerProps = {
  children: ReactNode;
  className?: string;
  prose?: boolean;
};

export function Container({ children, className = "", prose = false }: ContainerProps) {
  return (
    <div className={`${prose ? "container-prose" : "container-site"} ${className}`.trim()}>
      {children}
    </div>
  );
}

export function Section({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`section-y ${className}`.trim()}>
      {children}
    </section>
  );
}

const titleSize = {
  lg: "text-3xl leading-[1.16] md:text-[44px]",
  md: "text-2xl leading-[1.14] md:text-[28px]",
} as const;

/**
 * Section opener: eyebrow flanked by hairlines, display heading, one muted line.
 * `lg` opens a page section; `md` opens a sub-section inside one.
 */
export function SectionIntro({
  eyebrow,
  title,
  lead,
  align = "center",
  size = "lg",
  className = "",
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "center" | "start";
  size?: keyof typeof titleSize;
  className?: string;
}) {
  const centered = align === "center";
  return (
    <div
      className={`${centered ? "mx-auto max-w-2xl text-center" : "max-w-2xl"} ${className}`.trim()}
    >
      {eyebrow ? (
        <p className={`eyebrow ${centered ? "" : "eyebrow--start"}`.trim()}>{eyebrow}</p>
      ) : null}
      <h2
        className={`font-display text-balance text-ink-950 ${eyebrow ? (size === "lg" ? "mt-5" : "mt-3") : ""} ${titleSize[size]}`}
      >
        {title}
      </h2>
      {lead ? (
        <p
          className={`mt-4 text-base text-ink-700 ${size === "lg" ? "md:text-lg" : ""} ${centered ? "mx-auto max-w-xl" : ""}`}
        >
          {lead}
        </p>
      ) : null}
    </div>
  );
}
