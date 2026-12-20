import { audioContext, decode, holdAudio, startAudio } from "./context";
import { crossfadeFor, fadeInCurve, fadeOutCurve, loopBounds, nextSeam, voicePosition } from "./seam";
import { bufferVoice, probeDuration, streamVoice, type Voice } from "./voices";

// Decoding keeps ~350 KB per second of stereo in memory. Bigger files stream.
const STREAM_LIMIT = 24 * 1024 * 1024;
const FADE_IN = .8;
const FADE_OUT = .7;
const SEEK_FADE = .08;
const LOOKAHEAD = 3;

// Development builds list live tracks for the browser tests.
const live = new Set<unknown>();
if (import.meta.env?.DEV) Object.assign(window, { __loopTracks: live });

type Run = { fader: GainNode; voices: { voice: Voice; start: number; offset: number }[] };
const abort = () => new DOMException("The track was stopped", "AbortError");

/**
 * Plays a sound like an <audio> element (same properties and events), but
 * loops without the decoder gap: the seam is sample-accurate and, for loops
 * longer than two seconds, an equal-power crossfade joins an end and start
 * that do not match. Starting, pausing, seeking, muting and disposing all
 * ramp the gain, so nothing clicks.
 */
export class LoopTrack extends EventTarget {
  readonly HAVE_CURRENT_DATA = 2;
  readyState = 0;
  duration = NaN;
  paused = true;
  ended = false;
  private context: AudioContext;
  private master: GainNode;
  // Lowers this track while another layer speaks (music under a voice line).
  private ducker: GainNode;
  /** The level the ducker is heading to (1 = not lowered). */
  lowered = 1;
  private buffer: AudioBuffer | null = null;
  private stream: string | null = null;
  private bounds = { start: 0, end: 0 };
  private fade = 0;
  private offset = 0;
  private run: Run | null = null;
  private timer?: ReturnType<typeof setInterval>;
  private waiting: { resolve: () => void; reject: (error: unknown) => void }[] = [];
  private disposed = false;
  private level = 1;
  private silent = false;
  private looping = false;

  /** `output` replaces the speakers, e.g. to record the result in a test. */
  constructor(source: Blob | string, output?: AudioNode) {
    super();
    this.context = (output?.context as AudioContext | undefined) ?? audioContext();
    this.master = this.context.createGain();
    this.ducker = this.context.createGain();
    this.master.connect(this.ducker).connect(output ?? this.context.destination);
    live.add(this);
    void this.prepare(source);
  }

  private emit(type: string) { this.dispatchEvent(new Event(type)); }

  private async prepare(source: Blob | string) {
    try {
      const blob = typeof source === "string" ? await (await fetch(source)).blob() : source;
      if (this.disposed) return;
      if (blob.size > STREAM_LIMIT) {
        this.stream = URL.createObjectURL(blob);
        this.duration = await probeDuration(this.stream);
        this.bounds = { start: 0, end: this.duration };
      } else {
        const buffer = await decode(this.context, await blob.arrayBuffer());
        const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
        this.buffer = buffer;
        this.duration = buffer.duration;
        this.bounds = loopBounds(channels, buffer.sampleRate);
      }
      if (this.disposed) return;
      this.fade = crossfadeFor(this.bounds.end - this.bounds.start);
      this.readyState = 4;
      for (const type of ["loadedmetadata", "durationchange", "loadeddata", "canplay"]) this.emit(type);
      if (this.waiting.length) this.begin(FADE_IN);
    } catch (error) {
      if (this.disposed) return;
      this.settle(error);
      this.emit("error");
    }
  }

  private settle(error?: unknown) {
    const waiting = this.waiting;
    this.waiting = [];
    for (const { resolve, reject } of waiting) {
      if (error) reject(error);
      else resolve();
    }
  }

  play(): Promise<void> {
    if (this.disposed) return Promise.reject(abort());
    holdAudio(this, true);
    return startAudio(this.context).then(() => {
      if (this.disposed) throw abort();
      if (this.readyState < 4) return new Promise<void>((resolve, reject) => this.waiting.push({ resolve, reject }));
      this.begin(FADE_IN);
    }).catch((error: unknown) => {
      holdAudio(this, !this.paused);
      throw error;
    });
  }

  pause() {
    this.settle(abort());
    if (this.paused) return;
    this.offset = this.currentTime;
    this.halt(FADE_OUT);
    holdAudio(this, false);
    this.emit("pause");
  }

  /** Fade out and release everything. The track cannot play again. */
  dispose(fade = FADE_OUT) {
    if (this.disposed) return;
    this.disposed = true;
    live.delete(this);
    this.settle(abort());
    this.halt(fade);
    holdAudio(this, false);
    setTimeout(() => {
      this.master.disconnect();
      this.ducker.disconnect();
      if (this.stream) URL.revokeObjectURL(this.stream);
    }, (fade + .2) * 1000);
  }

  get currentTime() {
    const run = this.run;
    if (this.paused || !run) return this.offset;
    const now = this.context.currentTime;
    const voice = [...run.voices].reverse().find(item => item.start <= now) ?? run.voices[0];
    const position = voice.voice.position?.()
      ?? (this.looping ? voicePosition(voice.start, voice.offset, now, this.bounds.start, this.bounds.end)
        : voice.offset + Math.max(0, now - voice.start));
    return Math.min(position, this.duration);
  }

  set currentTime(time: number) { this.seek(time); }

  private seek(time: number) {
    if (!Number.isFinite(time)) return;
    this.offset = Math.max(0, Number.isFinite(this.duration) ? Math.min(time, this.duration) : time);
    this.ended = false;
    if (this.run) {
      this.halt(SEEK_FADE);
      this.begin(SEEK_FADE);
    }
    this.emit("timeupdate");
  }

  get released() { return this.disposed; }

  get volume() { return this.level; }
  set volume(value: number) { this.level = value; this.gain(); }
  get muted() { return this.silent; }
  set muted(value: boolean) { this.silent = value; this.gain(); }

  get loop() { return this.looping; }
  set loop(value: boolean) {
    if (value === this.looping) return;
    this.looping = value;
    const run = this.run;
    if (!run) return;
    for (const { voice } of run.voices) voice.setLoop(value);
    // A crossfade already under way cannot be taken back. Restart quietly.
    if (!value && run.voices.length > 1) this.seek(this.currentTime);
  }

  /** Smoothly scale this track (1 = full) without touching its volume. */
  duck(level: number) {
    this.lowered = level;
    const gain = this.ducker.gain;
    gain.cancelScheduledValues(this.context.currentTime);
    gain.setTargetAtTime(Math.max(0, Math.min(1, level)), this.context.currentTime, .13);
  }

  private gain() {
    const target = this.silent ? 0 : Math.max(0, Math.min(1, this.level));
    this.master.gain.setTargetAtTime(target, this.context.currentTime, .04);
  }

  private begin(fadeIn: number) {
    if (!this.paused || this.disposed) return;
    if (this.ended || this.offset >= this.duration) this.offset = 0;
    this.paused = false;
    this.ended = false;
    const now = this.context.currentTime;
    const fader = this.context.createGain();
    fader.connect(this.master);
    fader.gain.setValueAtTime(0, now);
    fader.gain.linearRampToValueAtTime(1, now + fadeIn);
    const run: Run = { fader, voices: [] };
    this.run = run;
    const offset = this.looping ? Math.min(this.offset, this.bounds.end - .01) : this.offset;
    this.spawn(run, now, Math.max(0, offset));
    this.timer = setInterval(this.tick, 250);
    this.settle();
    this.emit("play");
    this.emit("playing");
  }

  private spawn(run: Run, when: number, offset: number) {
    const voice = this.buffer
      ? bufferVoice(this.context, this.buffer, run.fader, this.bounds.start, this.bounds.end)
      : streamVoice(this.context, this.stream!, run.fader);
    voice.setLoop(this.looping);
    voice.onfinish = () => { if (this.run === run && run.voices.at(-1)?.voice === voice) this.finish(); };
    voice.begin(when, offset);
    run.voices.push({ voice, start: when, offset });
    return voice;
  }

  private tick = () => {
    const run = this.run;
    if (!run) return;
    this.emit("timeupdate");
    if (!this.looping || !this.fade) return;
    const now = this.context.currentTime;
    const last = run.voices[run.voices.length - 1];
    if (last.start > now) return;
    const { start, end } = this.bounds;
    const seam = nextSeam(last.start, last.offset, now + .05, start, end, this.fade);
    if (seam - now > LOOKAHEAD) return;
    const next = this.spawn(run, seam, start);
    last.voice.gain.gain.setValueCurveAtTime(fadeOutCurve, seam, this.fade);
    next.gain.gain.setValueCurveAtTime(fadeInCurve, seam, this.fade);
    last.voice.end(seam + this.fade + .05);
    run.voices = run.voices.slice(-2);
  };

  private finish() {
    this.halt(.01);
    this.offset = this.duration;
    this.ended = true;
    holdAudio(this, false);
    for (const type of ["timeupdate", "pause", "ended"]) this.emit(type);
  }

  private halt(fade: number) {
    const run = this.run;
    clearInterval(this.timer);
    this.paused = true;
    if (!run) return;
    this.run = null;
    const now = this.context.currentTime;
    const gain = run.fader.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + fade);
    for (const { voice } of run.voices) voice.end(now + fade + .02);
    setTimeout(() => run.fader.disconnect(), (fade + .15) * 1000);
  }
}
