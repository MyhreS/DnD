// No access to a developer's active Firebase project, .env or function secrets.
import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const scratch = await mkdtemp(join(tmpdir(), "cs-arena-"));
const local = (file) => join(scratch, file);
const test = process.argv.includes("--test");
try {
  const config = JSON.parse(await readFile("firebase.json", "utf8"));
  await mkdir(local("functions"));
  for (const file of ["firestore.rules", "storage.rules", "functions/lib", "functions/package.json"]) {
    await cp(file, local(file), { recursive: true });
  }
  await symlink(resolve("functions/node_modules"), local("functions/node_modules"), "junction");
  await writeFile(local("functions/.secret.local"), "GMAIL_APP_PASSWORD=unused-demo-placeholder\n");
  await writeFile(local("functions/.env.local"), "GMAIL_SENDER=arena@example.test\nAPP_URL=http://127.0.0.1:5461\n");
  await writeFile(local("firebase.json"), JSON.stringify({
    functions: { source: "functions" },
    firestore: { rules: "firestore.rules" },
    storage: { rules: "storage.rules" },
    emulators: {
      ...config.emulators, ui: { enabled: false },
      ...Object.fromEntries(["auth", "functions", "firestore", "storage"].map(service =>
        [service, { ...config.emulators[service], host: "127.0.0.1" }])),
    },
  }));

  // Keep the emulators' working directory disposable. Only reuse installed
  // browser and Java binaries. Never copy a login or read a cloud secret.
  const entry = new URL("host.mjs", import.meta.url).href;
  await writeFile(local("start.mjs"), "import " + JSON.stringify(entry) + ";\n");
  const keys = ["PATH", "PATHEXT", "SystemRoot", "ComSpec", "LANG", "TMPDIR", "TEMP", "TMP", "JAVA_HOME"];
  const windows = process.platform === "win32";
  const command = "node start.mjs" + (test ? " --test" : "") + (test && process.argv.includes("--webkit") ? " --webkit" : "");
  const child = spawn(windows ? "firebase.cmd" : "firebase", [
    "emulators:exec", "--project", "demo-campaign-desk", "--only", "auth,firestore,functions,storage",
    windows ? `"${command}"` : command,
  ], {
    cwd: scratch, stdio: "inherit", shell: windows,
    env: {
      ...Object.fromEntries(keys.filter(k => process.env[k]).map(k => [k, process.env[k]])),
      HOME: scratch, USERPROFILE: scratch, XDG_CONFIG_HOME: scratch, CLOUDSDK_CONFIG: scratch,
      FIREBASE_EMULATORS_PATH: process.env.FIREBASE_EMULATORS_PATH || join(homedir(), ".cache/firebase/emulators"),
      PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH ||
        chromium.executablePath().split(/[/\\]chromium-\d+[/\\]/)[0],
      // Allow a cold worker to start on a busy development machine.
      FUNCTIONS_DISCOVERY_TIMEOUT: "60", CI: "1", FIREBASE_CLI_DISABLE_UPDATE_CHECK: "1",
    },
  });
  // A terminal interrupt also reaches the CLI. Let it stop its JVMs before
  // removing the temporary project. Never stop someone else's emulator.
  const terminate = () => child.kill("SIGTERM");
  const interrupt = () => {};
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", terminate);
  const code = await new Promise((resolveExit, reject) => {
    child.on("error", reject);
    child.on("exit", (result, signal) => resolveExit(result ?? (signal === "SIGINT" ? 0 : 1)));
  });
  process.off("SIGINT", interrupt);
  process.off("SIGTERM", terminate);
  process.exitCode = code;
} finally {
  await rm(scratch, { recursive: true, force: true });
}
