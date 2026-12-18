import { nativeRatio, quality } from "./quality";
import { makeStage } from "./stage";
import { hunterLooks, portraitFrame } from "./hunterArt";
import { duration } from "./magic/gesture";
import * as T from "three";

// A shallow downward angle matches the perspective of the chapel floor.
// Place the camera's origin at the boot line shared by the fallback and rig.
export function createWorld(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, ...quality });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.set(0, 0.89, 9);
  camera.lookAt(0, 0, 0);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = makeStage(scene, canvas, wake);
  let selected = "";
  let magical = false;
  let castAt = 0;
  let requested = false;
  let still = 0;
  function resetSpell() {
    clearTimeout(still);
    still = castAt = 0;
    requested = false;
  }

  function spellAge(now: number) {
    if (!magical || !active) return -1;
    // With Reduce Motion, an intentional press shows the illuminated
    // pose as a single still, then restores the original portrait.
    if (motion.matches) return still ? duration / 2 : -1;
    if (requested) {
      castAt = now;
      requested = false;
    } else if (!castAt) castAt = now + 1800;
    const age = (now - castAt) / 1000;
    if (age > duration) castAt = now + 16000;
    return age >= 0 && age <= duration ? age : -1;
  }
  let active = true,
    framing = portraitFrame(""),
    editor = false,
    detail = false,
    frame = 0,
    previous = 0,
    disposed = false;

  function refresh() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || disposed) return;
    const mobile = w < 980;
    const x = editor || mobile ? 0.5 : 0.28;
    // Both editor canvases frame the figure from 8% to 88%. CSS places
    // that same frame around the portrait, including in the Live games column.
    const figure = editor ? 0.8 * h : mobile ? h - 120 : 0.75 * h;
    // In the gallery, move the camera to the upper body instead of enlarging
    // the rendered canvas. Keep tall crests and turned muzzles in the frame.
    const span = detail ? Math.min(2.26 * h, framing.detail * w) : Math.min(figure, w * framing.full);
    const floor = detail ? span + 0.035 * h : editor ? 0.88 * h : mobile ? h - 108 : 0.845 * h;
    const units = 2.25 / Math.max(1, span);
    Object.assign(camera, {
      left: -w * x * units,
      right: w * (1 - x) * units,
      top: floor * units,
      bottom: (floor - h) * units,
    });
    camera.updateProjectionMatrix();
    const ratio = nativeRatio(w, h, renderer.capabilities.maxTextureSize);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
      renderer.setDrawingBufferSize(w, h, ratio);
    wake();
  }
  function draw(now: number) {
    frame = 0;
    if (document.hidden || disposed || !canvas.dataset.model || renderer.getContext().isContextLost()) return;
    if (active && !motion.matches) frame = requestAnimationFrame(draw);
    if (now - previous < 1000 / 30 - 0.5) return;
    previous = now;
    stage.update(motion.matches ? 0 : now / 1000, spellAge(now));
    renderer.render(scene, camera);
    if (!canvas.dataset.painted) canvas.dataset.painted = "true";
  }
  function wake() {
    previous = -Infinity;
    if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function lost() {
    delete canvas.dataset.painted;
  }
  const resize = new ResizeObserver(refresh);
  resize.observe(canvas);
  motion.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", refresh);
  return {
    activate(visible: boolean) {
      active = visible;
      if (active) wake();
      else resetSpell();
    },
    cast() {
      if (!active || !magical || !canvas.dataset.painted) return;
      if (motion.matches) {
        clearTimeout(still);
        still = window.setTimeout(() => { still = 0; wake(); }, 3500);
      } else requested = true;
      wake();
    },
    rotate: stage.rotate,
    visit(appearanceId: string, editing: boolean, closeUp = false) {
      if (appearanceId !== selected) {
        selected = appearanceId;
        magical = !!hunterLooks.find(look => look.id === selected)?.spell;
        resetSpell();
      }
      framing = portraitFrame(appearanceId);
      editor = editing;
      detail = closeUp;
      stage.show(appearanceId);
      refresh();
    },
    dispose() {
      disposed = true;
      resetSpell();
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", refresh);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", refresh);
      stage.dispose();
      renderer.dispose();
    },
  };
}
