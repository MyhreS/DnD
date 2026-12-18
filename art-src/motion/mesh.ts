// Export the real game skin in bind pose. No display geometry is substituted.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Bone, Texture } from "three";
import { hunterLooks } from "../../src/world/hunterArt";
import { buildHunter } from "../../src/world/rig";

const [out, ...selection] = process.argv.slice(2);
if (!out) throw Error("Give an output directory for the intermediate mesh data.");
mkdirSync(out, { recursive: true });
for (const look of hunterLooks) {
  if (!look.magic || (selection.length && !selection.includes(look.id))) continue;
  const rig = buildHunter(look.id, new Texture(), true);
  const { skeleton, geometry } = rig.mesh;
  const bones = skeleton.bones.map(bone => ({
    name: bone.name,
    parent: bone.parent instanceof Bone ? bone.parent.name : null,
    offset: bone.position.toArray(),
  }));
  const attr = (name: string) => Array.from(geometry.getAttribute(name).array);
  const skin = {
    look, bones,
    vertices: attr("position"),
    faces: Array.from(geometry.index!.array),
    weights: attr("skinWeight"),
    joints: attr("skinIndex"),
    projections: attr("projections"),
    facet: attr("facet"),
  };
  writeFileSync(join(out, look.id + ".json"), JSON.stringify(skin));
  console.log(look.id, skin.vertices.length / 3, "vertices,", bones.length, "bones");
  rig.dispose();
}
