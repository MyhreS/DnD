// Whether a video file carries a soundtrack, read from its container so every
// browser agrees: an MP4/MOV "soun" handler, or a WebM/MKV audio codec id.
// The index sits at the start or, in an unoptimised MP4, at the end.
const window = 4 * 1024 * 1024;
const mp4Sound = /hdlr[\s\S]{8}soun/;
const webmSound = /A_(?:OPUS|VORBIS|AAC|MPEG|PCM|AC3|EAC3|FLAC|DTS|TRUEHD)/;

export async function hasSoundtrack(file: Blob) {
  const parts = file.size <= window * 2 ? [file] : [file.slice(0, window), file.slice(-window)];
  for (const part of parts) {
    const text = new TextDecoder("latin1").decode(await part.arrayBuffer());
    if (mp4Sound.test(text) || webmSound.test(text)) return true;
  }
  return false;
}
