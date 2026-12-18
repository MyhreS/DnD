import * as T from "three";
import { shadowFloor, windowLight } from "./windowShadow";
import { buildHunter } from "./rig";
import { hunterAtlas } from "./hunterArt";
import { castShadow, soleShadow, wetStone } from "./paving";

export function makeStage(scene: T.Scene, canvas: HTMLCanvasElement, wake: () => void) {
  const group = new T.Group();
  scene.add(group);
  const candles = new T.PointLight(0xffa24f, 1.04, 4.2);
  candles.position.set(-1.05, 0.76, 0.98);
  const spill = new T.PointLight(0xffbd7b, 0.7, 4.2);
  spill.position.set(1.05, 1.12, -0.64);
  const key = new T.DirectionalLight(0xfff2e2, 1.71);
  key.position.set(-1.5, 3.3, 5.4);
  const rim = new T.DirectionalLight(0xb9dfff, 4.3);
  rim.position.set(...windowLight);
  const lantern = new T.PointLight(0x67bfff, 0, 0.85);
  group.add(key, rim, candles, spill, lantern, new T.HemisphereLight(0xe1edff, 0xc0ada7, 1.47));

  const contact = soleShadow();
  const plane = new T.PlaneGeometry(1, 1);
  const footprints = new T.Group();
  const shade = castShadow();
  const shadow = shadowFloor();
  const floor = new T.Mesh(shadow.geometry, shade);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -1;
  floor.visible = false;
  group.add(floor, footprints);

  let model: ReturnType<typeof buildHunter> | undefined;
  let mirror: ReturnType<typeof wetStone> | undefined;
  let lamp: T.Bone | undefined;
  const loader = new T.TextureLoader();
  let current = "",
    turn = 0;
  function show(id: string) {
    if (current === id) return;
    floor.visible = false;
    shade.uniforms.atlas.value?.dispose();
    shade.uniforms.atlas.value = null;
    current = id;
    turn = 0;
    delete canvas.dataset.model;
    delete canvas.dataset.painted;
    if (mirror) {
      group.remove(mirror);
      mirror.material.dispose();
      mirror = undefined;
    }
    if (model) {
      group.remove(model.mesh);
      footprints.clear();
      model.dispose();
      model = undefined;
      lamp = undefined;
    }
    const url = hunterAtlas(id);
    if (!url) return;
    loader.load(url.replace(".webp", "-shadow.webp"), (map) => {
      if (current !== id || shade.uniforms.atlas.value) {
        map.dispose();
        return;
      }
      map.flipY = false;
      map.generateMipmaps = false;
      map.minFilter = T.LinearFilter;
      shade.uniforms.atlas.value = map;
      floor.visible = true;
      wake();
    });
    loader.load(url, (map) => {
      if (current !== id || model) {
        map.dispose();
        return;
      }
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 16;
      model = buildHunter(id, map);
      lamp = model.mesh.skeleton.getBoneByName("Lantern");
      mirror = wetStone(model.mesh, map);
      group.add(model.mesh, mirror);
      const scale = model.mesh.scale.x;
      for (const [i, sole] of model.soles.entries()) {
        shade.uniforms.soles.value[i].set(
          sole.x * scale,
          sole.z * scale,
          (sole.width * scale) / 2,
          (sole.length * scale) / 2,
        );
        const print = new T.Mesh(plane, contact);
        print.rotation.x = -Math.PI / 2;
        print.scale.set(sole.width * scale * 2.08, sole.length * scale * 1.97, 1);
        print.position.set(sole.x * scale, 0.001, sole.z * scale);
        footprints.add(print);
      }
      model.mesh.rotation.y = turn;
      canvas.dataset.model = id;
      wake();
    });
  }
  return {
    show,
    get angle() { return turn; },
    rotate(angle: number) {
      if (turn === angle) return;
      turn = angle;
      if (!model) return;
      model.mesh.rotation.y = turn;

      wake();
    },
    update(t: number, castAge = -1, action = 0) {
      if (!model || !mirror) return;
      footprints.rotation.y = turn;
      shade.uniforms.angle.value = turn;
      mirror.material.uniforms.yaw.value = Math.cos(turn);
      model.animate(t, 1, castAge, action);
      if (floor.visible) shadow.update(model.mesh);
      candles.intensity = 1.02 + 0.11 * Math.sin(t * 4.2) + 0.042 * Math.sin(t * 13.5);
      spill.intensity = 0.7 + 0.12 * Math.sin(t * 6.1);
      lantern.intensity = lamp ? .044 + .006 * Math.sin(3.8 * t) : 0;
      if (lamp) {
        lantern.position.set(0, -117, 0);
        group.worldToLocal(lamp.localToWorld(lantern.position));
        lantern.position.z += .1;
      }
    },
    dispose() {
      show("");
      plane.dispose();
      shadow.geometry.dispose();
      shade.dispose();
      contact.map?.dispose();
      contact.dispose();
      scene.remove(group);
    },
  };
}
