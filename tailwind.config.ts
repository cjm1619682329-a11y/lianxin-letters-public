import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        campus: {
          ink: "#20312b",
          pine: "#2f6f5e",
          lake: "#4e9f9a",
          spring: "#f8b7b1",
          rice: "#fff8eb",
          mist: "#edf7f4"
        }
      },
      boxShadow: {
        soft: "0 18px 60px rgba(38, 78, 70, 0.12)"
      },
      borderRadius: {
        ui: "8px"
      }
    }
  },
  plugins: []
};

export default config;
