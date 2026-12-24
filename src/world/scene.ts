import { nativeRatio, quality } from "./quality";
import { makeStage } from "./stage";
import { wardrobe as hunterLooks, portraitFrame } from "./hunterArt";
import { actionClock, duration, stillMs } from "./actionClock";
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
  let selected: typeof hunterLooks[number] | undefined;
  const clock = actionClock();
  let still = false, restore = 0;
  function resetAction(count?: number) {
    clearTimeout(restore);
    restore = 0;
    still = false;
    clock.reset(count);
  }
  function actionAge(now: number) {
    if (!active || !selected?.magic) return -1;
    if (!motion.matches) return clock.age(now);
    // Reduce Motion only shows the chosen action at its peak, on demand.
    return still ? duration / 2 : -1;
  }
  function motionChanged() {
    resetAction();
    refresh();
  }
  let active = true,
    framing = portraitFrame(""),
    editor = false,
    detail = false,
    frame = 0,
    previous = 0,
    disposed = false,
    onscreen = true;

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
    // A spell stays inside the same frame as the relaxed pose. Turning or
    // lifting a hand never moves the camera or changes the figure's scale.
    const units = 2.25 / Math.max(1, span);
    camera.left = -w * x * units;
    camera.right = w * (1 - x) * units;
    camera.top = floor * units;
    camera.bottom = (floor - h) * units;
    camera.updateProjectionMatrix();
    const ratio = nativeRatio(w, h, renderer.capabilities.maxTextureSize);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
      renderer.setDrawingBufferSize(w, h, ratio);
    wake();
  }
  function draw(now: number) {
    frame = 0;
    if (document.hidden || disposed || !canvas.dataset.model || renderer.getContext().isContextLost()) return;
    // Every hunter breathes; only the six mages also cast. The loop rests
    // while the tab is hidden or the canvas is scrolled off screen.
    const animated = active && onscreen && !motion.matches;
    if (animated) frame = requestAnimationFrame(draw);
    if (now - previous < 1000 / 30 - 0.5) return;
    previous = now;
    const age = actionAge(now);
    stage.update(animated ? now / 1000 : 0, age, clock.index);
    renderer.render(scene, camera);
    // Start the hold once the pose has rendered. Compiling the first
    // shader for an effect should never consume its time on screen.
    if (still && !restore) {
      restore = window.setTimeout(() => {
        still = false;
        restore = 0;
        wake();
      }, stillMs);
    }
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
  const sight = new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    if (onscreen) wake();
  });
  sight.observe(canvas);
  motion.addEventListener("change", motionChanged);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", refresh);
  return {
    activate(visible: boolean) {
      active = visible;
      if (active) wake();
      else resetAction();
    },
    cast(index = 0) {
      if (!active || !selected?.magic || !canvas.dataset.painted || !clock.request(index)) return;
      if (motion.matches) {
        clearTimeout(restore);
        restore = 0;
        still = true;
      }
      wake();
    },
    rotate: stage.rotate,
    visit(appearanceId: string, editing: boolean, closeUp = false, hunterId?: string) {
      if (appearanceId !== selected?.id) {
        selected = hunterLooks.find(look => look.id === appearanceId);
        resetAction(selected?.actions?.length ?? 0);
      }
      framing = portraitFrame(appearanceId);
      editor = editing;
      detail = closeUp;
      stage.show(appearanceId, hunterId);
      refresh();
    },
    dispose() {
      disposed = true;
      resetAction();
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", motionChanged);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", refresh);
      stage.dispose();
      renderer.dispose();
    },
  };
}
