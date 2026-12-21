import * as T from "three";
import { hunterLooks } from "@/world/hunterArt";
import { makeStage } from "@/world/stage";
import type { Place } from "./hall";

/** One transparent drawing surface for the whole party. Each Hunter has the
 * lights, bones, ground shadows and reflections of their character viewer. */
export function animateHall(host: HTMLElement, figures: HTMLElement[], ids: string[]) {
  const doc = host.ownerDocument;
  if (!doc.defaultView) return;
  const screenWindow = doc.defaultView;

  const canvas = doc.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const moving = ids.some(id => hunterLooks.some(look => look.id === id && look.magic));
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  renderer.autoClear = false;
  // The first manual clear precedes Three's scene background setup.
  // A motionless party may only draw once, so keep that frame transparent.
  renderer.setClearColor(0x000000, 0);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.set(0, 0.89, 9);
  camera.lookAt(0, 0, 0);

  let places: Place[] = [];
  let next = 0;
  let previous = -Infinity;
  let stopped = false;
  function wake() {
    if (!next && !stopped && !doc.hidden) next = screenWindow.requestAnimationFrame(draw);
  }
  const actors = ids.map((id, index) => {
    const scene = new T.Scene();
    const stage = makeStage(scene, figures[index], wake);
    stage.show(id);
    return { scene, stage };
  });
  host.append(canvas);
  function draw(now: number) {
    next = 0;
    if (stopped || doc.hidden || !places.length || renderer.getContext().isContextLost()) return;
    if (!figures.some(figure => figure.dataset.model)) return;
    // Only mages have animated poses. Hold the rendered still frame for
    // the other parties and let the candlelight move on the CSS layer.
    if (moving) wake();
    if (moving && now - previous < 1000 / 20 - 0.5) return;
    previous = now;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    renderer.clear();
    // Centre the camera on each pair of boots along the same floor line.
    for (const [i, { stage, scene }] of actors.entries()) {
      const figure = figures[i];
      if (!figure.dataset.model) continue;
      const { x, feet, height } = places[i];
      const units = 2.25 / height;
      camera.left = -x * aspect * units;
      camera.right = (1 - x) * aspect * units;
      camera.top = feet * units;
      camera.bottom = (feet - 1) * units;
      camera.updateProjectionMatrix();
      stage.update(now * 0.00075 + i * 1.73);
      renderer.clearDepth();
      renderer.render(scene, camera);
      if (!figure.dataset.painted) figure.dataset.painted = "true";
    }
  }
  function dispose() {
    if (stopped) return;
    stopped = true;
    screenWindow.cancelAnimationFrame(next);
    doc.removeEventListener("visibilitychange", wake);
    canvas.removeEventListener("webglcontextlost", dispose);
    canvas.remove();
    actors.forEach(actor => actor.stage.dispose());
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  }
  canvas.addEventListener("webglcontextlost", dispose);
  doc.addEventListener("visibilitychange", wake);
  return {
    resize(layout: Place[]) {
      if (stopped || !layout.length) return;
      places = layout;
      const w = host.clientWidth;
      const h = host.clientHeight;
      const ratio = Math.min(screenWindow.devicePixelRatio, 2304 / w, 1440 / h, renderer.capabilities.maxTextureSize / Math.max(w, h));
      renderer.setDrawingBufferSize(w, h, ratio);
      actors.forEach(({ stage }, i) => stage.rotate((0.5 - places[i].x) * 0.34));
      previous = -Infinity;
      wake();
    },
    dispose,
  };
}
