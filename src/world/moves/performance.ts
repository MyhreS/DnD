import type * as T from "three";
import { hunterLooks } from "../hunterArt";
import { duration } from "../actionClock";
import { radiance } from "../magic/radiance";
import { raptor } from "../magic/raptor";
import { battle } from "./battle";
import { equipment } from "./carving";
import { archery, flight } from "./hunt";
import { pose } from "./pose";
import { envelope } from "../magic/gesture";
import { chains } from "./chains";
import { force, shadow } from "./feral";
import { insignia } from "./trinkets";
import { water } from "./waters";

export function performance(id: string, mesh: T.SkinnedMesh) {
  const actions = hunterLooks.find(a => a.id === id)?.actions;
  const actor = pose(mesh), kit = equipment(mesh);
  const fx = radiance(mesh, 416, "Action light");
  let companion: ReturnType<typeof raptor> | undefined;
  let active = false;
  fx.paint(0);
  return {
    reset: actor.reset,
    crouch(index: number, age: number) {
      const move = actions?.[index]?.move;
      if (move === "quake" || move === "slam")
        return (move === "slam" ? 114 : 90) * envelope(age, 1.42, 1.96, 2.49, 3.89);
      return move === "gore" ? 47 * envelope(age, .89, 1.87, 2.48, 3.78) : 0;
    },
    animate(t: number, age: number, index: number) {
      const move = actions?.[index]?.move;
      if (active) {
        kit.hide();
        if (companion) companion.bird.visible = false;
      }
      if (!move || age < 0 || age > duration) {
        if (active) fx.paint(t);
        active = false;
        return;
      }
      active = true;
      actor.play(move, t, age);
      switch (move) {
        case "shield": case "sun": case "forge": case "cleave": case "bell":
        case "radiance": case "axe": case "sparks": case "molten": case "rapier":
        case "poison": case "daggers":
          battle(kit, fx, actor, move, t, age);
          break;
        case "draw": case "loose":
          archery(kit, fx, actor, move, age);
          break;
        case "falcon": case "release": case "raven":
          companion ??= raptor(mesh, false, id === "rook");
          flight(companion, fx, actor, move, t, age);
          break;
        case "lantern": case "lights": case "fog": case "tide": case "chart": case "wave":
          water(fx, actor, move, t, age);
          if (move === "tide") insignia(kit, fx, actor, move, t, age);
          break;
        case "roar": case "howl": case "chest": case "gore": case "slam": case "quake":
          force(kit, fx, actor, move, t, age);
          break;
        case "moon": case "eye": case "drain": case "strike": case "claw":
        case "rend": case "smoke": case "plague":
          shadow(kit, fx, actor, move, t, age);
          break;
        case "break":
          chains(kit, fx, actor.right, actor.left, t, age, envelope(age,.31,.95,2.77,3.66), true);
          break;
        default:
          insignia(kit, fx, actor, move, t, age);
      }
      fx.paint(t);
    },
    dispose() {
      kit.dispose();
      companion?.dispose();
      fx.dispose();
    },
  };
}
