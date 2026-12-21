import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_BUILD__: JSON.stringify(Date.now()),
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      // screen.html is the session screen window (see display/lib/window.ts),
      // dm-screen.html the DM's private board (see campaignDesk/board/window.ts).
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        screen: fileURLToPath(new URL("./screen.html", import.meta.url)),
        dmScreen: fileURLToPath(new URL("./dm-screen.html", import.meta.url)),
      },
      output: {
        manualChunks: {
          firebase: ["firebase/app", "firebase/auth", "firebase/firestore"],
          vendor: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
  plugins: [
    // The session screen only shows blobs the DM desk hands it. Lock it down in
    // builds (the dev server needs inline scripts for hot reload).
    {
      name: "session-screen-csp",
      apply: "build",
      enforce: "post",
      generateBundle(_, bundle) {
        const page = bundle["screen.html"];
        if (page?.type !== "asset") return;
        const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
          + "img-src blob:; media-src blob:; form-action 'none'; base-uri 'self'";
        page.source = String(page.source)
          .replace(/<link rel="manifest"[^>]*>/, "")
          .replace("<head>", `<head>\n  <meta http-equiv="Content-Security-Policy" content="${policy}">`);
      },
    },
    // Serve the reader's fonts and image decoders locally, on demand. Only
    // static library resources go in the bundle. Document bytes stay in Storage.
    {
      name: "pdf-reader-resources",
      apply: "build",
      generateBundle() {
        const root = new URL("./node_modules/pdfjs-dist/", import.meta.url);
        for (const dir of ["cmaps", "standard_fonts", "iccs", "wasm"]) {
          for (const name of readdirSync(new URL(dir + "/", root))) {
            if (name.startsWith("quickjs")) continue;
            const path = dir + "/" + name;
            this.emitFile({ type: "asset", fileName: "pdf-reader/" + path, source: readFileSync(new URL(path, root)) });
          }
        }
        this.emitFile({ type: "asset", fileName: "pdf-reader/LICENSE", source: readFileSync(new URL("LICENSE", root)) });
      },
    },
    react({
      // React Compiler — auto-memoises components/hooks at build time.
      babel: {
        plugins: [["babel-plugin-react-compiler", { target: "19" }]],
      },
    }),
    VitePWA({
      // "prompt": a new build installs and waits; the app shows a passive
      // top notice and waits for Refresh or a sustained idle/background period.
      registerType: "prompt",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Catacombs & Starspawns",
        short_name: "C&S",
        description:
          "Companion app for our Catacombs & Starspawns campaign — hunters, live play and the Codex.",
        theme_color: "#0a0a0c",
        background_color: "#0a0a0c",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        categories: ["games", "entertainment"],
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}", "world/**/*.webp", "pwa-*.png", "apple-touch-icon.png", "favicon.svg"],
        // Don't precache the large handbook PDF or the iOS splash images.
        globIgnores: ["**/splash/**", "**/handbook/**", "pdf-reader/**"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/__/, /\.pdf$/],
        cleanupOutdatedCaches: true,
        // NOTE: we deliberately do NOT runtime-cache the ~26MB handbook PDF.
        // iOS gives an installed PWA a small storage quota; caching a file that
        // large evicts the app-shell precache and white-screens the app on the
        // next launch. The PDF is fetched fresh on demand instead (see
        // features/handbook/lib/handbookPdf.ts).
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
