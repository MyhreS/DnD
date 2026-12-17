// A fresh, local-only preview. These UI tests never need Firebase credentials.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";

export function requireEmulators() {
  const demo = "demo-campaign-desk";
  if (process.env.GCLOUD_PROJECT !== demo || process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9099" ||
    process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8080") throw new Error("Use the local demo emulators.");
  return demo;
}

export async function previewFixture(port, engine = chromium, emulators = false) {
  const local = !emulators && process.env.BASE;
  const BASE = local || `http://127.0.0.1:${port}`;
  if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("Use a local preview.");
  mkdirSync("screenshots", { recursive: true });
  let server;
  if (!local) {
    const project = emulators && process.env.GCLOUD_PROJECT === "demo-protected" ? "demo-protected" : "demo-campaign-desk";
    Object.assign(process.env, {
      VITE_FIREBASE_API_KEY: "demo", VITE_FIREBASE_PROJECT_ID: project,
      VITE_FIREBASE_AUTH_DOMAIN: "localhost", VITE_FIREBASE_STORAGE_BUCKET: project + ".appspot.com",
      VITE_FIREBASE_APP_ID: "demo", VITE_FIREBASE_MEASUREMENT_ID: "", VITE_FIREBASE_EMULATORS: "1",
    });
    server = await createServer({ server: { host: "127.0.0.1", port, strictPort: true }, logLevel: "error" });
    await server.listen();
  }
  const browser = await engine.launch(engine === chromium ? {
    headless: true, executablePath: process.env.CHROME_PATH || undefined,
    args: process.platform === "darwin" ? ["--use-angle=metal", "--mute-audio"] : ["--mute-audio"],
    ignoreDefaultArgs: ["--disable-popup-blocking"],
  } : { headless: true });
  const outside = new Set();
  async function newContext(options = {}) {
    const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce", ...options });
    context.setDefaultTimeout(12000);
    await context.route("**/*", (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === new URL(BASE).origin || ["data:", "blob:"].includes(url.protocol)) return route.continue();
      if (emulators && url.hostname === "127.0.0.1" && ["9099", "8080", "5001", "9199"].includes(url.port)) return route.continue();
      if (url.hostname === "fonts.googleapis.com") return route.fulfill({ body: "", contentType: "text/css" });
      if (url.hostname === "apis.google.com" && url.pathname === "/js/api.js") return route.abort();
      // Firestore WebChannel may probe connectivity as a listener closes.
      // Keep the probe offline. Only its exact image and cache buster are expected.
      if (emulators && request.method() === "GET" && request.resourceType() === "image"
        && /^https?:\/\/www\.google\.com\/images\/cleardot\.gif\?zx=[a-z0-9]{2,14}$/.test(url.href)) return route.abort();
      outside.add(url.hostname);
      return route.abort();
    });
    return context;
  }
  async function close() {
    await browser.close();
    await server?.close();
    if (outside.size) throw new Error("Unexpected external hosts: " + [...outside].join(", "));
  }
  return { BASE, newContext, close };
}
