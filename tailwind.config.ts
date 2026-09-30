import type { Config } from "tailwindcss";

/**
 * Avero "frosted glass at midnight" palette (see design/Design.md).
 * Semantic names are kept from the previous system:
 *   ink   = foreground text, brightest (950) to quietest (400)
 *   chalk = canvas (50), lifted canvas (100), glass hairline (200)
 *   paper = frosted glass surface
 *   signal = the single violet CTA fill; accent = luminous text highlight
 */
const palette = {
  ink: {
    950: "#d8ecf8",
    800: "#d1e4fa",
    700: "#c7d3ea",
    600: "#9da7ba",
    500: "#8a94a8",
    400: "#7a849a",
  },
  chalk: {
    50: "#05060f",
    100: "#0a0c19",
    200: "#bad7f71f",
  },
  paper: "#bad6f708",
  signal: {
    DEFAULT: "#663af3",
    hover: "#7650f6",
    fg: "#ffffff",
  },
  /** Frosted wash for hover / selected surfaces */
  frost: {
    DEFAULT: "#bad6f70f",
    hover: "#bad6f71f",
  },
  accent: "#b6d9fc",
  arc: "#98c0ef",
  danger: "#f2887a",
  success: "#7fd6c4",
};

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: palette,
      fontFamily: {
        display: [
          "var(--font-display)",
          "Space Grotesk",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        sans: ["var(--font-sans)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        md: "6px",
        lg: "10px",
        xl: "16px",
        "2xl": "16px",
        "3xl": "16px",
      },
      maxWidth: {
        site: "1200px",
        prose: "680px",
      },
      boxShadow: {
        hairline: "inset 0 0 0 1px rgba(186, 215, 247, 0.12)",
        "hairline-strong": "inset 0 0 0 1px rgba(186, 215, 247, 0.24)",
        glass:
          "inset 0 1px 1px rgba(199, 211, 234, 0.12), inset 0 24px 48px rgba(199, 211, 234, 0.05), 0 24px 32px rgba(6, 6, 14, 0.7)",
      },
    },
  },
  plugins: [],
};

export default config;
