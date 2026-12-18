import * as T from "three";
import { envelope } from "../magic/gesture";
import { limb } from "./limb";

export function pose(mesh: T.SkinnedMesh) {
  const { skeleton } = mesh;
  const bone = (name: string) => skeleton.getBoneByName(name)!;
  const head = bone("Head"), chest = bone("Chest");
  const right = limb(skeleton, -1), left = limb(skeleton, 1);
  const lower = bone("LowerRightHand") ? [limb(skeleton, -1, true), limb(skeleton, 1, true)] : [];
  const arms = [right, left, ...lower];
  const inverse = new T.Matrix4();
  const eye = bone("ShoulderEye"), top = bone("UpperLid"), bottom = bone("LowerLid");
  const tendrils = skeleton.bones.filter(b => b.name.startsWith("Tendril"));
  const origin = new T.Vector3(), sight = new T.Vector3();
  const source = eye ?? bone("Lantern") ?? chest;
  return {
    right: right.grip, left: left.grip, origin, sight, lower,
    reset() {
      chest.rotation.y = 0;
      for (const arm of arms) arm.reset();
    },
    play(move: string, t: number, age: number) {
      const hold = envelope(age, .05, 1.06, 3.15, 4.42);
      const gather = envelope(age, .02, 1.08, 1.43, 1.98);
      const hit = envelope(age, 1.43, 1.98, 2.81, 4.2);
      const glance = Math.sin(2.35 * age - 2.4) * hold;
      const beat = envelope(age, .8, 1.11, 2.9, 3.48) * (.5 + .5 * Math.cos((age - 1.07) * 7.3));
      const draw = move === "draw" ? envelope(age, .54, 1.62, 3.02, 3.68) : envelope(age, .54, 1.62, 2.28, 2.56);
      const brace = envelope(age, .13, 1.24, 2.9, 4.12);
      const tilt = (lean: number, turn: number, pitch: number, gaze: number) => {
        chest.rotation.x += lean;
        chest.rotation.y = turn;
        head.rotation.x += pitch;
        head.rotation.y += gaze;
      };
      switch (move) {
        case "oath": case "courtesy": case "salute": {
          const bow = envelope(age, .79, 1.82, 2.53, 3.88);
          const court = move === "courtesy", royal = move === "salute";
          right.lift(hold, .12, 1.76, -.12, -.87, -.34, royal ? .1 : .88);
          left.lift(brace, court ? -.54 : .04, royal ? 1.18 : .19, court ? .2 : .03, royal ? .12 : -.18, .59);
          tilt((court ? .38 : .09) * bow, (royal ? -.27 : .12) * hold, .23 * bow, -.12 * brace);
          break;
        }
        case "shield": case "sun": case "forge":
          left.lift(hold, .51 + .22 * hit, .83, -.03, -.47, -.27, 1);
          right.lift(brace, .08, move === "sun" ? 1.67 : .64, .1, -.32, .12, 1);
          tilt(.13 * gather - .08 * hit, -.23 * hold, -.09 * hold, .3 * brace);
          break;
        case "bell": case "lantern":
          right.lift(hold, .59, 1.2, .06, .02, -.22, .87);
          right.lift(beat, move === "bell" ? .31 : .05, .1, .018);
          left.lift(brace, .05, .54, .07, -.18, .69);
          tilt(-.06 * brace, .15 * hold, .17 * hold, -.43 * hold + .08 * glance);
          break;
        case "cleave": case "axe": case "sparks": case "molten":
          right.lift(gather, .81, 1.36, .26, -.29, -.12, 1);
          right.lift(hit, .87, move === "sparks" ? .04 : .35, -.12, -.54, -.13, 1);
          left.lift(hold, -.19, .63, .13, -.2, -.23, .84);
          tilt(-.16 * gather + .24 * hit, -.29 * gather + .37 * hit, -.18 * gather + .09 * hit, .3 * gather - .3 * hit);
          break;
        case "radiance": case "rapier": case "poison":
          right.lift(hold, .21, 1.17, .03, .04, .08, .92);
          right.lift(hit, move === "rapier" ? 1 : .08, move === "rapier" ? -.81 : .34, -.05, -.38);
          left.lift(brace, -.18, .71, .16, -.28, .26);
          tilt(-.1 * gather + .09 * hit, -.15 * gather + .27 * hit, .07 * gather, -.34 * hold);
          break;
        case "scout":
          right.lift(hold, .88, 1.76, .12, -.45, .93);
          left.lift(brace, -.04, .7, .07, -.53, .04, .5);
          tilt(.13 * hold, .21 * glance, -.12 * hold, .38 * glance);
          break;
        case "draw": case "loose":
          left.lift(hold, 1.11, .27, .12, -.14, .17, 1);
          right.lift(hold, .5, 1.14, -.15, -.95, 0, .78);
          right.lift(draw, -.33, .66, .35, .2, -.4, .22);
          tilt(-.07 * hold, -.24 * hold, .03 * draw, .51 * hold);
          break;
        case "falcon": case "release": case "raven": {
          const send = move === "release" ? envelope(age, 1.49, 2.2, 2.35, 3.57) : 0;
          left.lift(hold, .2, 1.35, .11, -.12, -.25, .7);
          left.lift(send, .43, -.29, .06);
          right.lift(brace, .13, move === "raven" ? 1.62 : .67, .05, -.48, .42);
          tilt(-.05 * brace, -.12 * hold, -.11 * gather - .35 * send, .45 * hold - .64 * send);
          break;
        }
        case "daggers": case "strike": case "claw": case "rend": {
          const pair = move === "daggers";
          const crossing = pair ? 0 : hit;
          right.lift(hold, .22, 1.17, .19, -.21, .17, pair ? 1 : -.35);
          right.lift(crossing, .51, -.29, -.29, -.5);
          left.lift(hold, .17, 1.15, move === "rend" ? -.13 : .14, -.19, .21, pair ? 1 : -.29);
          left.lift(crossing, .68, -.15, -.16, -.26);
          tilt(.13 * hold + .18 * crossing, .23 * gather - .29 * crossing, -.07 * hold, -.18 * gather + .25 * crossing);
          break;
        }
        case "roar": case "howl": case "chest": case "gore": case "slam": case "quake": {
          const down = move === "slam" || move === "quake";
          const lunge = move === "gore";
          const yell = move === "howl" || move === "roar";
          const batter = move === "chest";
          for (const [i, arm] of [right, left].entries()) {
            const pound = batter ? (i ? hold - beat : beat) : 0;
            arm.lift(down || lunge ? gather : hold, down ? .73 : .06, yell ? 1.01 : 1.59, .1, .03, .1, 1);
            arm.lift(pound, .13, .26, -.18, -.82);
            if (down || lunge) arm.lift(hit, lunge ? -.49 : .37, .26, lunge ? .19 : -.09, -.33, -.14, .82);
          }
          tilt((yell ? -.18 : -.1) * (down ? gather : hold) + (lunge ? .55 : down ? .48 : .04) * hit,
            .1 * glance, (yell ? -.39 : -.09) * hold + (down ? .16 : -.08) * hit, .13 * glance);
          break;
        }
        case "vow": case "halo": case "break": {
          const open = move === "break" ? hit : move === "halo" ? hold : 0;
          for (const arm of [right, left]) {
            arm.lift(hold, .17, 1.37, -.23, -.43, .08);
            arm.lift(open, move === "break" ? .4 : .69, .23, move === "break" ? .32 : .18, .34);
          }
          for (const arm of lower) arm.lift(brace, .25, 1.44, -.12 + .21 * open, -.74 + .71 * open, .62);
          tilt(-.06 * open, .08 * glance, .23 * brace - .5 * open, -.09 * glance);
          break;
        }
        case "eye": case "drain":
          left.lift(hold, .24, move === "drain" ? 1.58 : .41, -.16, -.2, .12);
          right.lift(brace, .14, 1.18, .02, -.56, .52);
          tilt(.07 * hold, -.36 * hold, .1 * hold, .51 * hold);
          top.rotation.x = top.rotation.x * (1 - hold) - .25 * hold;
          bottom.rotation.x = bottom.rotation.x * (1 - hold) + .2 * hold;
          eye.rotation.y = eye.rotation.y * (1 - hold) + .36 * glance;
          for (const [i, bone] of tendrils.entries()) bone.rotation.z += .43 * hold * Math.sin(t * 4 + i * 1.7);
          break;
        case "rose": case "fan": case "north":
          right.lift(hold, .21, 1.32, -.01, -.17, .74, .44);
          right.lift(hit, .17, .19, -.04, -.15);
          left.lift(brace, -.18, .61, .1, -.44, .05);
          tilt(-.055 * hold, -.1 * brace, .18 * hold, -.2 * hold + .1 * glance);
          break;
        case "smoke": case "plague": case "lights": case "fog":
        case "tide": case "wave": case "chart": case "moon": case "thorns": {
          const raise = move === "moon" || move === "thorns" || move === "chart";
          const part = move === "wave" || move === "fog" || move === "smoke";
          right.lift(hold, .28, raise ? 1.55 : .92, .02, -.3, .7);
          left.lift(brace, .22, part ? .89 : 1.35, .01, -.44, .73);
          for (const arm of [right, left]) arm.lift(hit, part ? .31 : .11, .23, .18, .55);
          tilt((raise ? -.13 : .09) * hold, .17 * gather - .1 * hit, (raise ? -.23 : .12) * hold, .27 * glance);
          break;
        }
      }
      mesh.updateMatrixWorld(true);
      inverse.copy(mesh.matrixWorld).invert();
      for (const arm of arms) arm.follow(inverse, t, hold);
      sight.set(-16, 30, 65).applyMatrix4(head.matrixWorld).applyMatrix4(inverse);
      source.getWorldPosition(origin).applyMatrix4(inverse);
      if (eye) origin.z += 34;
      else if (source !== chest) origin.y -= 117;
      else origin.z += 99;
    },
  };
}

export type Pose = ReturnType<typeof pose>;
