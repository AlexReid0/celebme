import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        snap: {
          yellow: "#FFFC00",
          yellowDark: "#F2EF00",
          black: "#0A0A0A",
          ink: "#161616",
          ghost: "#1F1F1F",
          smoke: "#2A2A2A",
          cloud: "#FAFAFA",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        snap: "0 8px 0 0 #0A0A0A",
        snapSm: "0 4px 0 0 #0A0A0A",
      },
      animation: {
        "pulse-fast": "pulse 1.2s cubic-bezier(0.4,0,0.6,1) infinite",
        "slide-up": "slideUp 0.4s ease-out",
        wiggle: "wiggle 0.6s ease-in-out",
      },
      keyframes: {
        slideUp: {
          "0%": { transform: "translateY(12px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        wiggle: {
          "0%,100%": { transform: "rotate(-2deg)" },
          "50%": { transform: "rotate(2deg)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
