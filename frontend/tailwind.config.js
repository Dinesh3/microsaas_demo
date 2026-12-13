/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#17243B",
          50: "#F1F5FA",
          100: "#DFE6F0",
          400: "#64748B",
          600: "#43536D",
          700: "#283954",
          900: "#0F172A",
        },
        brass: {
          DEFAULT: "#2563EB",
          50: "#EFF6FF",
          100: "#DBEAFE",
          400: "#1D4ED8",
          600: "#1D4ED8",
        },
        canvas: "#F7F9FD",
        violet: "#7C3AED",
        rust: "#C24150",
        moss: "#047857",
      },
      fontFamily: {
        display: ["'Manrope'", "sans-serif"],
        body: ["'Inter'", "sans-serif"],
      },
      boxShadow: {
        card: "0 4px 24px rgba(30, 58, 138, 0.045)",
        elevated: "0 14px 40px rgba(30, 58, 138, 0.10)",
        modal: "0 24px 80px rgba(15, 23, 42, 0.20)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
}
