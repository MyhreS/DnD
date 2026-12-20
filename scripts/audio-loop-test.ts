// Checks that looping sound joins its end to its beginning without a click
// or a gap. A test tone is generated in the page with a deliberate mismatch
// (the file ends mid-wave, at -0.3) and 40 ms of silent "decoder padding" at
// both ends. The output of LoopTrack is recorded across two seams, plus the
// fade in and fade out, and compared with a plain native loop of the same
// file, which must fail the same checks (so the test can see a click).
//   bun scripts/audio-loop-test.ts            (Chromium + WebKit)
import { chromium, webkit, type Browser } from "playwright";
import { crossfadeFor, loopBounds, nextSeam, voicePosition } from "../src/lib/audio/seam";

function ok(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

// Pure helpers.
ok(crossfadeFor(1.5) === 0, "short loops stay gapless without a crossfade");
ok(crossfadeFor(10) === 1 && crossfadeFor(120) === 3, "crossfade is min(3 s, 10%)");
const padded = new Float32Array(1000).map((_, i) => (i < 40 || i >= 960 ? 0 : .5));
const bounds = loopBounds([padded], 1000);
ok(bounds.start === .04 && bounds.end === .96, "padding is trimmed: " + JSON.stringify(bounds));
ok(loopBounds([new Float32Array(1000)], 1000).end === 1, "a silent file keeps its length");
ok(Math.abs(voicePosition(0, 0, 2.5, 0, 2) - .5) < 1e-9, "native wrap position");
ok(Math.abs(nextSeam(0, 0, 0, 0, 10, 1) - 9) < 1e-9, "first seam");
ok(Math.abs(nextSeam(0, 9.5, 0, 0, 10, 1) - 9.5) < 1e-9, "a voice inside the fade wraps natively once");

const built = await Bun.build({ entrypoints: [new URL("../src/lib/audio/loopTrack.ts", import.meta.url).pathname], target: "browser", format: "esm" });
ok(built.success, "bundle LoopTrack");
const bundle = (await built.outputs[0].text()).replace(/export\s*\{\s*LoopTrack\s*\};?/, "window.LoopTrack = LoopTrack;");

// AudioWorklet needs a secure context: serve the page from localhost.
const server = Bun.serve({
  port: 0,
  fetch: () => new Response(`<button id="go">go</button><script type="module">${bundle}</script>`, { headers: { "content-type": "text/html" } }),
});

const LENGTH = 3.25;
const RECORD = 8.2;

async function measure(browser: Browser, native: boolean) {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.goto(server.url.href);
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    w.context = new AudioContext();
    document.getElementById("go")!.onclick = () => void (w.context as AudioContext).resume();
  });
  await page.click("#go");
  const result = await page.evaluate(async ({ LENGTH, RECORD, native }) => {
    const w = window as unknown as { context: AudioContext; LoopTrack: new (file: Blob, output: AudioNode) => { loop: boolean; play(): Promise<void>; dispose(): void; addEventListener: EventTarget["addEventListener"] } };
    const context = w.context as AudioContext;
    const rate = context.sampleRate;
    // 16-bit WAV: two tones, 40 ms of silence either side.
    const pad = Math.round(.04 * rate);
    const body = Math.round(LENGTH * rate);
    const frames = body + 2 * pad;
    const data = new DataView(new ArrayBuffer(44 + frames * 2));
    const text = (at: number, value: string) => [...value].forEach((c, i) => data.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF"); data.setUint32(4, 36 + frames * 2, true); text(8, "WAVEfmt ");
    data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true);
    data.setUint32(24, rate, true); data.setUint32(28, rate * 2, true); data.setUint16(32, 2, true);
    data.setUint16(34, 16, true); text(36, "data"); data.setUint32(40, frames * 2, true);
    for (let i = 0; i < body; i++) {
      const t = i / rate;
      const value = .3 * Math.sin(2 * Math.PI * 220 * t) + .3 * Math.sin(2 * Math.PI * 331 * t);
      data.setInt16(44 + (pad + i) * 2, Math.round(value * 32767), true);
    }
    const file = new Blob([data.buffer], { type: "audio/wav" });

    const source = `registerProcessor("tap", class extends AudioWorkletProcessor {
      process(inputs) { const c = inputs[0][0]; this.port.postMessage(c ? c.slice() : new Float32Array(128)); return true; }
    });`;
    await context.audioWorklet.addModule(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
    const tap = new AudioWorkletNode(context, "tap");
    const blocks: Float32Array[] = [];
    let recording = false;
    tap.port.onmessage = event => { if (recording) blocks.push(event.data); };
    const sink = context.createGain();
    sink.gain.value = 0;
    tap.connect(sink).connect(context.destination);

    if (native) {
      const buffer = await context.decodeAudioData(await file.arrayBuffer());
      const plain = context.createBufferSource();
      plain.buffer = buffer;
      plain.loop = true;
      plain.connect(tap);
      recording = true;
      plain.start();
      await new Promise(done => setTimeout(done, (RECORD - .4) * 1000));
      plain.stop();
    } else {
      const track = new w.LoopTrack(file, tap);
      track.loop = true;
      await new Promise(done => track.addEventListener("loadeddata", done, { once: true }));
      recording = true;
      await track.play();
      await new Promise(done => setTimeout(done, (RECORD - 1.2) * 1000));
      track.dispose();
      await new Promise(done => setTimeout(done, 1200));
    }
    recording = false;
    const samples = new Float32Array(blocks.reduce((sum, b) => sum + b.length, 0));
    blocks.reduce((at, b) => (samples.set(b, at), at + b.length), 0);

    // Steady state: skip the fade in (and leading silence) and the fade out.
    let first = samples.findIndex(x => Math.abs(x) > 1e-3);
    if (first < 0) first = 0;
    let jump = 0;
    for (let i = 1; i < samples.length; i++) jump = Math.max(jump, Math.abs(samples[i] - samples[i - 1]));
    const from = first + Math.round(1 * rate);
    const to = first + Math.round((RECORD - 2) * rate);
    const span = Math.round(.02 * rate);
    let quietest = Infinity;
    for (let at = from; at + span < to; at += span / 2) {
      let sum = 0;
      for (let i = at; i < at + span; i++) sum += samples[i] * samples[i];
      quietest = Math.min(quietest, Math.sqrt(sum / span));
    }
    const tail = samples.subarray(samples.length - Math.round(.1 * rate));
    return { seconds: samples.length / rate, jump, quietest, tail: Math.max(...tail.map(Math.abs)) };
  }, { LENGTH, RECORD, native });
  await page.close();
  ok(!errors.length, errors.join("; "));
  return result;
}

// The tone itself changes by at most ~0.022 per sample at 48 kHz.
const MAX_JUMP = .06;
// The tone's RMS is ~0.3. A 20 ms window must never drop below a third.
const MIN_RMS = .1;

let failures = 0;
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]] as const) {
  const browser = await type.launch({ args: name === "chromium" ? ["--autoplay-policy=no-user-gesture-required"] : [] });
  try {
    const track = await measure(browser, false);
    const control = await measure(browser, true);
    console.log(name, "LoopTrack", fmt(track), "| native loop", fmt(control));
    ok(track.seconds > 7, `${name}: recorded ${track.seconds.toFixed(1)} s`);
    ok(control.jump > MAX_JUMP || control.quietest < MIN_RMS, `${name}: the control should click or gap`);
    ok(track.jump < MAX_JUMP, `${name}: discontinuity ${track.jump.toFixed(3)} at a seam or fade`);
    ok(track.quietest > MIN_RMS, `${name}: gap, 20 ms RMS fell to ${track.quietest.toFixed(3)}`);
    ok(track.tail < 1e-3, `${name}: still sounding after dispose`);
  } catch (error) {
    failures++;
    console.error("FAIL", String(error));
  } finally {
    await browser.close();
  }
}

function fmt(result: { jump: number; quietest: number }) {
  return `max jump ${result.jump.toFixed(3)}, min 20 ms RMS ${result.quietest.toFixed(3)}`;
}

void server.stop(true);
if (failures) process.exit(1);
console.log("audio loop: seams and fades are smooth");
