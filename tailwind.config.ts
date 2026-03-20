import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0f0f0f",
        surface: "#1a1a1a",
        "surface-2": "#252525",
        accent: "#1DB954",
        "accent-hover": "#17a349",
        handoff: "#1a0a2e",
        muted: "#a3a3a3",
      },
    },
  },
  plugins: [],
};
export default config;
