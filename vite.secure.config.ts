import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  root: "secure",
  publicDir: false,
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: { outDir: "../functions/secure-entry", emptyOutDir: true },
  plugins: [react(), {
    name: "campaign-illustration",
    generateBundle() {
      // Ship the game's public cover locally. No cross-site image request.
      const source = readFileSync(new URL("./public/world/council.webp", import.meta.url));
      this.emitFile({ type: "asset", fileName: "council.webp", source });
    },
  }],
});
