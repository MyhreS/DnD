// A valid 12-second silent WAV. Keep the test quiet even on an unmuted machine.
export function silence() {
  const pcm = Buffer.alloc(12 * 8000, 128);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(pcm.length + 36, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24);
  header.writeUInt32LE(8000, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return { name: "Private-cue.wav", mimeType: "audio/wav", buffer: Buffer.concat([header, pcm]) };
}

// Encode a synthetic stage inside the browser with its own supported codec.
// With `sound`, a quiet tone is recorded as the film's soundtrack.
export async function film(page, { sound = false, name = sound ? "Loud-storm" : "Hidden-storm" } = {}) {
  const { type, bytes } = await page.evaluate(async sound => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    const stream = canvas.captureStream(10);
    const tone = sound && new AudioContext();
    if (tone) {
      const out = tone.createMediaStreamDestination();
      const oscillator = tone.createOscillator();
      const gain = tone.createGain();
      gain.gain.value = .02;
      oscillator.connect(gain).connect(out);
      oscillator.start();
      await tone.resume();
      stream.addTrack(out.stream.getAudioTracks()[0]);
    }
    const type = ["video/webm", "video/mp4"].find(format => MediaRecorder.isTypeSupported(format));
    const encoder = new MediaRecorder(stream, { mimeType: type });
    const chunks = [];
    const ended = new Promise(resolve => { encoder.onstop = resolve; });
    encoder.ondataavailable = event => chunks.push(event.data);
    encoder.start();
    for (let i = 1; i <= 15; i++) {
      ctx.fillStyle = "hsl(" + i * 12 + " 40% 50%)";
      ctx.fillRect(0, 0, 128, 96);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    encoder.stop();
    await ended;
    stream.getTracks().forEach(track => track.stop());
    if (tone) await tone.close();
    return { type, bytes: Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())) };
  }, sound);
  return { name: name + "." + type.slice(6), mimeType: type, buffer: Buffer.from(bytes) };
}
