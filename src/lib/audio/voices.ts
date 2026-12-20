// A voice is one pass through the file with its own gain, so two can overlap
// at the loop seam. Decoded files play from an AudioBuffer; very large files
// stream through a media element routed into the same graph.

export interface Voice {
  gain: GainNode;
  begin(when: number, offset: number): void;
  end(when: number): void;
  setLoop(loop: boolean): void;
  /** Media element voices know their real position. */
  position?(): number;
  onfinish?: () => void;
}

export function bufferVoice(context: AudioContext, buffer: AudioBuffer, out: AudioNode, loopStart: number, loopEnd: number): Voice {
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  source.loopStart = loopStart;
  source.loopEnd = loopEnd;
  source.connect(gain).connect(out);
  let started = false;
  let stopped = false;
  const voice: Voice = {
    gain,
    begin(when, offset) {
      started = true;
      source.start(when, offset);
    },
    end(when) {
      stopped = true;
      if (!started) return gain.disconnect();
      try { source.stop(when); } catch { gain.disconnect(); }
    },
    setLoop(loop) { source.loop = loop; },
  };
  source.onended = () => {
    gain.disconnect();
    if (!stopped) voice.onfinish?.();
  };
  return voice;
}

export function streamVoice(context: AudioContext, url: string, out: AudioNode): Voice {
  const element = new Audio();
  element.preload = "auto";
  element.src = url;
  const source = context.createMediaElementSource(element);
  const gain = context.createGain();
  source.connect(gain).connect(out);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const later = (when: number, run: () => void) => setTimeout(run, Math.max(0, (when - context.currentTime) * 1000));
  const voice: Voice = {
    gain,
    begin(when, offset) {
      element.currentTime = offset;
      timer = later(when, () => void element.play().catch(() => undefined));
    },
    end(when) {
      stopped = true;
      clearTimeout(timer);
      later(when + .02, () => {
        element.pause();
        element.removeAttribute("src");
        element.load();
        source.disconnect();
        gain.disconnect();
      });
    },
    setLoop(loop) { element.loop = loop; },
    position: () => element.currentTime,
  };
  element.onended = () => { if (!stopped) voice.onfinish?.(); };
  return voice;
}

/** Duration of a streamed file without decoding it. */
export function probeDuration(url: string) {
  return new Promise<number>((resolve, reject) => {
    const element = new Audio();
    element.preload = "metadata";
    element.onloadedmetadata = () => resolve(element.duration);
    element.onerror = () => reject(element.error ?? new Error("Audio failed to load"));
    element.src = url;
  });
}
