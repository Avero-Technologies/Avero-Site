import Link from "next/link";
import { type ComponentProps } from "react";

const frost = "shadow-hairline hover:shadow-hairline-strong";

const variants = {
  primary:
    "bg-signal text-white hover:bg-signal-hover shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_0_0_1px_rgba(102,58,243,0.6),0_8px_24px_rgba(102,58,243,0.35)]",
  secondary: `bg-frost text-white hover:bg-frost-hover ${frost}`,
  ghost: `bg-transparent text-ink-800 hover:bg-frost hover:text-white ${frost}`,
  tertiary: "bg-transparent text-accent hover:text-white underline-offset-4 hover:underline px-0",
} as const;

const sizes = {
  sm: "min-h-9 px-4 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-[15px]",
} as const;

type ButtonVariant = keyof typeof variants;
type ButtonSize = keyof typeof sizes;

type Common = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
  showArrow?: boolean;
};

type ButtonAsButton = Common &
  Omit<ComponentProps<"button">, "className" | "children"> & { href?: undefined };

type ButtonAsLink = Common & {
  href: string;
  type?: never;
  disabled?: never;
} & Omit<ComponentProps<"a">, "className" | "children" | "href">;

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  showArrow = true,
  ...props
}: ButtonAsButton | ButtonAsLink) {
  const classes = [
    "group relative inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background-color,box-shadow,color,transform] duration-200 ease-out active:scale-[0.97]",
    "disabled:cursor-not-allowed disabled:opacity-50 no-underline",
    variants[variant],
    sizes[size],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span>{children}</span>
      {showArrow && variant !== "tertiary" ? (
        <span
          className="translate-x-0 opacity-70 transition-transform duration-300 group-hover:translate-x-0.5"
          aria-hidden="true"
        >
          →
        </span>
      ) : null}
    </>
  );

  if ("href" in props && props.href) {
    const { href, ...rest } = props;
    return (
      <Link href={href} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  const buttonProps = props as ButtonAsButton;
  return (
    <button className={classes} {...buttonProps}>
      {content}
    </button>
  );
}
