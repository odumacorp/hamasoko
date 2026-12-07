import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FAFAF7",
        ink: "#1F2A2E",
        muted: "#55656B",
        line: "#E3E6E1",
        // Teal 600 and coral 600 keep 4.5:1 contrast with white text.
        teal: { 50: "#EDF7F6", 100: "#D5EDEA", 200: "#ACDAD5", 400: "#4FA9A0", 600: "#1F7A72", 700: "#19625C", 900: "#103D3A" },
        coral: { 50: "#FDF1EE", 100: "#FBE0D9", 300: "#F2A08B", 600: "#C2462B", 700: "#A23921" },
      },
      boxShadow: { soft: "0 1px 2px rgba(31,42,46,.05), 0 6px 20px rgba(31,42,46,.07)" },
      borderRadius: { card: "1.125rem" },
    },
  },
  plugins: [],
} satisfies Config;
