import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B0B0B",
        brand: "#FACC15",
        muted: "#6B6E65",
        green: "#293D2D",
        paper: "#FBFAF6",
        "paper-deep": "#F3F1E9",
        line: "#E6E5DC",
      },
      fontFamily: {
        head: ["var(--font-head)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      fontSize: {
        display: "var(--type-display)",
        "page-title": "var(--type-page-title)",
        "section-title": "var(--type-section-title)",
        subheading: "var(--type-subheading)",
        "body-lg": "var(--type-body-large)",
        body: "var(--type-body)",
        nav: "var(--type-nav)",
        button: "var(--type-button)",
        label: "var(--type-label)",
        small: "var(--type-small)",
        caption: "var(--type-caption)",
        "table-heading": "var(--type-table-heading)",
        table: "var(--type-table)",
        badge: "var(--type-badge)",
        breadcrumb: "var(--type-breadcrumb)",
        helper: "var(--type-helper)",
        stat: "var(--type-stat)",
      },
    },
  },
} satisfies Config;
