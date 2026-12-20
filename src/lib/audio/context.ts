// One AudioContext for the whole app, unlocked by the first gesture.

type Ctor = typeof AudioContext;
let shared: AudioContext | null = null;
let listening = false;
const audible = new Set<unknown>();

function wake() {
  if (!shared || shared.state === "running" || shared.state === "closed") return;
  void shared.resume().catch(() => undefined);
  // iOS 14 and older only leave the suspended state after a sound starts.
  try {
    const blip = shared.createBufferSource();
    blip.buffer = shared.createBuffer(1, 1, 22050);
    blip.connect(shared.destination);
    blip.start();
  } catch { /* closed or not allowed yet */ }
}

function listen() {
  if (listening) return;
  listening = true;
  for (const type of ["pointerdown", "touchend", "keydown"]) {
    window.addEventListener(type, () => { if (audible.size) wake(); }, { capture: true, passive: true });
  }
  // iOS interrupts the context for calls and backgrounding.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && audible.size) wake(); });
}

export function audioContext() {
  if (shared && shared.state !== "closed") return shared;
  const Context: Ctor | undefined = window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
  if (!Context) throw new DOMException("Web Audio is unavailable", "NotSupportedError");
  shared = new Context({ latencyHint: "playback" });
  // Web Audio follows the iPhone's silent switch unless told it is playback.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  try { if (session) session.type = "playback"; } catch { /* unsupported */ }
  listen();
  return shared;
}

/** Call from a click or tap so a later track may start without one. */
export function primeAudio() {
  try { audioContext(); } catch { return; }
  wake();
}

/** Keep the context awake while `owner` wants sound. */
export function holdAudio(owner: unknown, on: boolean) {
  if (on) audible.add(owner);
  else audible.delete(owner);
}

/** Resume the context, or report that the browser wants a gesture first. */
export async function startAudio(context: AudioContext) {
  if (context.state === "running") return;
  wake();
  await Promise.race([context.resume().catch(() => undefined), new Promise(done => setTimeout(done, 300))]);
  if ((context.state as string) !== "running") throw new DOMException("Audio needs a tap first", "NotAllowedError");
}

export function decode(context: AudioContext, data: ArrayBuffer) {
  // Older WebKit only offers the callback form.
  return new Promise<AudioBuffer>((resolve, reject) => {
    const promise = context.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
    promise?.then(resolve, reject);
  });
}
