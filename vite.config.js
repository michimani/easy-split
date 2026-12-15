// vite.config.js
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset URLs so chrome-extension:// pages resolve scripts/CSS.
  base: "./",
  build: {
    rollupOptions: {
      input: {
        main: "./src/main.ts",
        popup: "./popup.html",
      },
      output: {
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash].[ext]",
      },
    },
  },
});
