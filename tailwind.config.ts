import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0b111b",
        foreground: "#f3f4f6",
        primary: {
          DEFAULT: "#00d4ff",
          foreground: "#0b111b",
        },
        accent: {
          DEFAULT: "#00d4ff",
          foreground: "#0b111b",
        },
        border: "rgba(0, 212, 255, 0.15)",
        input: "rgba(0, 212, 255, 0.1)",
        ring: "#00d4ff",
      },
      fontFamily: {
        orbitron: ["var(--font-orbitron)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
