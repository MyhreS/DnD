import assert from "node:assert/strict";
import { createServer as httpServer } from "node:http";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { requireEmulators } from "../preview-fixture.mjs";
import { seed, seats } from "./seed.mjs";

const projectId = requireEmulators();
assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, "127.0.0.1:9199");
assert.equal(process.env.FIREBASE_EMULATOR_HUB, "127.0.0.1:4400");
const storageBucket = projectId + ".appspot.com";
const admin = initializeApp({ projectId, storageBucket }, "arena");
const root = fileURLToPath(new URL("../../", import.meta.url));
process.chdir(root);
Object.assign(process.env, {
  VITE_FIREBASE_API_KEY: "demo-arena", VITE_FIREBASE_PROJECT_ID: projectId,
  VITE_FIREBASE_AUTH_DOMAIN: "localhost", VITE_FIREBASE_STORAGE_BUCKET: storageBucket,
  VITE_FIREBASE_APP_ID: "demo", VITE_FIREBASE_MEASUREMENT_ID: "", VITE_FIREBASE_EMULATORS: "1",
});

// Only the local Auth emulator accepts this unsigned token. Separate origins
// keep the two sessions independent even in tabs of the same browser.
function emulatedLogin(uid) {
  const email = "arena@" + projectId + ".iam.gserviceaccount.com";
  const iat = Math.floor(Date.now() / 1000);
  const claims = {
    uid, iss: email, sub: email, iat, exp: iat + 3600,
    aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
  };
  return [{ alg: "RS256", typ: "JWT" }, claims]
    .map(part => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + ".emulator-signature";
}

const host = "127.0.0.1";
const urls = Object.fromEntries(seats.map(({ role, port }) => [role, "http://" + host + ":" + port]));
// Keep separate browser origins for Auth but share Vite's compiler and cache.
// Both addresses and both credentials are disposable and local to this run.
let vite;
let second;
try {
  await seed(admin);
  vite = await createServer({
    root, envDir: false, logLevel: "error", cacheDir: "node_modules/.vite-arena",
    server: { host, port: seats[0].port, strictPort: true, cors: false, hmr: { host, clientPort: seats[0].port } },
    plugins: [{
      name: "local-arena", apply: "serve",
      transformIndexHtml(html) {
        const logins = Object.fromEntries(seats.map(({ role, port, uid }) => [port, { role, token: emulatedLogin(uid) }]));
        return html.replace("</head>", `<script>
          const seat = ${JSON.stringify(logins)}[location.port];
          if (seat && ["127.0.0.1", "localhost"].includes(location.hostname)) {
            localStorage.removeItem("cs-preview");
            localStorage.setItem("cs-test-token", seat.token);
            document.title = "Arena · " + seat.role + " · " + document.title;
          }
        </script></head>`);
      },
    }],
  });
  await vite.listen();
  second = httpServer(vite.middlewares);
  second.listen(seats[1].port, host);
  await once(second, "listening");
  console.log("\nThe Last Ferry · Local test arena");
  for (const [role, url] of Object.entries(urls)) console.log(role + "   " + url);
  console.log("Choose Play as DM in the first tab and Play as Hunter in the second. Select Silas Reed and enter the code on the DM’s screen.\n");
  if (process.argv.includes("--test")) {
    const { play } = await import("./play.mjs");
    await play(urls);
  } else {
    await new Promise(done => {
      process.once("SIGINT", done);
      process.once("SIGTERM", done);
    });
  }
} finally {
  if (second?.listening) await new Promise(done => second.close(done));
  await vite?.close();
  await deleteApp(admin);
}
