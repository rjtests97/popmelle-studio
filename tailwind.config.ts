import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#12141a",
        panel: "#f6f7f9",
        line: "#e4e7ec",
        brand: "#e0479e",
      },
      borderRadius: { xl2: "14px" },
    },
  },
  plugins: [],
};
export default config;
