import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "var(--paper)",
        ink: "var(--ink)",
        card: { dark: "var(--card-dark)", cream: "var(--card-cream)" },
        brand: { red: "var(--red)", yellow: "var(--yellow)", blue: "var(--blue)" },
        nav: {
          bg: "var(--nav-bg)",
          fg: "var(--nav-fg)",
          muted: "var(--nav-muted)",
          line: "var(--nav-line)",
          rule: "var(--nav-rule)",
          search: "var(--nav-search)",
          cta: "var(--nav-cta)",
          "cta-fg": "var(--nav-cta-fg)",
        },
        ok: "var(--ok)",
        warn: "var(--warn)",
        danger: "var(--danger)",
        info: "var(--info)",
      },
      borderRadius: { tile: "var(--r)", field: "14px" },
      fontFamily: {
        display: ["var(--display)"],
        sans: ["var(--sans)"],
      },
      spacing: { gap: "var(--gap)" },
    },
  },
  plugins: [],
};
export default config;
