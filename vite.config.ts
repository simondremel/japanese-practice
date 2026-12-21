/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the build works at https://<user>.github.io/japanese-practice/ and locally.
export default defineConfig({
  base: "./",
  plugins: [react()],
  test: { environment: "node" },
});
