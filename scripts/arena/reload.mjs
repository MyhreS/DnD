// WebKit also reports a page error for a local WebChannel fetch it cancels
// on navigation. Match only cancellations observed on this page during this
// reload, once each. A new document must still receive a fresh live turn.
const reloads = new WeakMap();

function channel(input) {
  const { origin, pathname, searchParams } = new URL(input);
  if (origin !== "http://127.0.0.1:8080" || !/^\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel$/.test(pathname)) return;
  const session = searchParams.get("SID");
  const request = searchParams.get("RID");
  // The cache buster and last acknowledged message can change on a retry.
  if (session && request) return JSON.stringify([pathname, searchParams.get("database"), session, request]);
}

export function observePage(page, engine, errors) {
  if (engine === "webkit") page.on("requestfailed", request => {
    const cancelled = reloads.get(page);
    if (!cancelled || request.failure()?.errorText !== "cancelled") return;
    const id = channel(request.url());
    if (id) cancelled.add(id);
  });
  page.on("pageerror", error => {
    const cancelled = reloads.get(page);
    const match = /^\/127\.0\.0\.1:8080\/\S+ due to access control checks\.$/.test(error.message);
    if (cancelled && error.name === "Fetch API cannot load http" && match) {
      const id = channel("http:/" + error.message.split(" ")[0]);
      if (id && cancelled.delete(id)) return;
    }
    errors.push(error.message.replace(/\?VER=\S+/, "?…"));
  });
  page.on("crash", () => errors.push("A browser page crashed."));
}

export async function refresh(page, url) {
  reloads.set(page, new Set());
  try {
    if (url) await page.goto(url, { waitUntil: "domcontentloaded" });
    else await page.reload({ waitUntil: "domcontentloaded" });
  }
  finally { reloads.delete(page); }
}
