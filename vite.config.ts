import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served from https://spendrax.github.io/Prove-It/ (GitHub Pages).
export default defineConfig({
  base: "/Prove-It/",
  plugins: [react()],
});
