/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        bonaNova: ["Bona Nova", "serif"],
        lato: ["Lato", "sans-serif"],
        "source-code-pro": ["Source Code Pro", "monospace"],
      },
      colors: {
        ink: "#18181b",
        "canvas-white": "#ffffff",
        hairline: "#eaeaea",
        "deep-red": "#b42318",
        "soft-lavender": "#f4f1fe",
        "lavender-border": "#e4e3f5",
      },
    },
  },
  plugins: [],
};
