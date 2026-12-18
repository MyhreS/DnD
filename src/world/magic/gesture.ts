import * as T from "three";
import { duration } from "../actionClock";

// Time in seconds from the player's gesture. The right hand leads, the
// left follows a fraction later. All transforms have a defined rest pose
// so changing outfits mid-cast or pausing animation cannot leave drift.
export const release = 1.34;
const sustain = duration - 3.3;
export const ease = T.MathUtils.smoothstep;

// Ease through the crest of the gesture. Keep the original anticipation
// and follow-through, and leave the real clock running for moving effects.
export function spellPhase(elapsed: number) {
  return elapsed - sustain * ease(elapsed, 1.15, duration - 1.15);
}

export function envelope(age: number, start: number, peak: number, hold: number, end: number) {
  return ease(age, start, peak) * (1 - ease(age, hold, end));
}

function arm(skeleton: T.Skeleton, s: number, id: string) {
  const ritual = id === "moonveil" || id === "mothwitch";
  const name = s < 0 ? "Right" : "Left";
  const joint = (part: string) => skeleton.getBoneByName(name + part)!;
  const upper = joint("UpperArm"), elbow = joint("Forearm"), hand = joint("Hand");
  const clavicle = joint("Clavicle");
  const fingers = Array.from({ length: 5 }, (_, i) => ({
    root: joint("Finger" + i), middle: joint("Knuckle" + i), tip: joint("Tip" + i),
  }));
  const palm = new T.Vector3(), tips = fingers.map(() => new T.Vector3());
  const wrist = new T.Vector3();
  const change = new T.Matrix4();
  return {
    palm, tips, wrist,
    pose(age: number, action: number) {
      const fire = id === "cinder";
      const lead = s < 0;
      const lift = envelope(age, lead ? 0 : .17, lead ? .96 : 1.18, 1.77, 3.1);
      const aim = envelope(age, .09, 1.04, 1.08, release + .1);
      const thrust = envelope(age, 1.1, 1.46, 1.59, 2.52);
      const settle = envelope(age, 1.55, 1.91, 1.96, 2.88);
      if (action === 1) {
        // Gather with fingers curled towards one another. Lead the ice
        // spear with the right hand and let the starfall follow the left.
        const open = envelope(age, .97, 1.65, 2.14, 2.93);
        const split = id === "cinder" || id === "bonecaller";
        const reach = id === "frostthorn" && lead || id === "moonveil" && !lead;
        clavicle.rotation.z += s * .065 * lift;
        upper.rotation.z += s * (.05 * lift + (split ? .21 : .055) * open);
        upper.rotation.x -= .27 * lift + (reach ? .66 : .06) * open;
        upper.rotation.y = s * (-.55 * lift + (split ? .56 : .19) * open);
        elbow.rotation.x -= 1.28 * lift + (lead ? .14 : -.17) * open;
        elbow.rotation.z = -s * .12 * aim;
        hand.rotation.y += s * (1.2 * lift - .27 * open);
        hand.rotation.x = -.25 * aim + .26 * open;
        hand.rotation.z = s * (.17 * aim - .25 * open);
      } else if (action === 2) {
        const part = envelope(age, .64, 1.38, 2.01, 2.93);
        const high = id === "moonveil" || id === "frostthorn";
        const ward = id === "stormbinder";
        clavicle.rotation.z += s * .082 * lift;
        upper.rotation.z += s * (.06 * lift + (ward ? .01 : .23) * part);
        upper.rotation.x -= .17 * aim + (ward ? .79 : high ? .48 : .31) * part;
        upper.rotation.y = s * (-.46 * aim + (ward ? -.33 : .04) * part);
        elbow.rotation.x -= .93 * lift + (high ? .77 : ward ? .04 : .32) * part;
        elbow.rotation.z = -s * .21 * aim;
        hand.rotation.y += s * (.58 * lift + .31 * part);
        hand.rotation.x = -.71 * part;
        hand.rotation.z = s * .24 * part;
      } else if (id === "frostthorn" || id === "bonecaller") {
        // Pull the spirits up by the fingertips. The frost mage instead
        // pushes the wall of ice outward with the heels of both palms.
        const bone = id === "bonecaller";
        const spread = envelope(age, .84, 1.69, 1.9, 2.87);
        const pull = envelope(age, .21, .94, .96, 1.65);
        clavicle.rotation.z += s * .092 * lift;
        upper.rotation.z += s * (.12 * lift + .22 * spread);
        upper.rotation.x -= (bone ? .36 : .24) * lift + .12 * spread;
        upper.rotation.y = s * (-.41 * lift + .39 * spread);
        elbow.rotation.x -= (bone ? 1.21 : 1.11) * lift + .28 * spread;
        elbow.rotation.z = -s * .09 * pull;
        hand.rotation.y += s * ((bone ? .67 : 1.28) * lift - .48 * spread);
        hand.rotation.x = bone ? .47 * pull - .44 * spread : -.49 * lift - .22 * spread;
        hand.rotation.z = s * (.13 * aim - .17 * spread);
      } else if (ritual) {
        // Cup the object, then spread both hands to free it. The witch
        // sends her swarm a little ahead of the opening of her left hand.
        const part = envelope(age, 1.03, 1.76, 2.04, 2.83);
        const flourish = id === "mothwitch" ? .18 * s * aim : 0;
        clavicle.rotation.z += s * .065 * lift;
        upper.rotation.z += s * (.09 * lift + .24 * part);
        upper.rotation.x -= .35 * lift + .14 * part + flourish;
        upper.rotation.y = s * (-.52 * lift + .57 * part);
        elbow.rotation.x -= 1.09 * lift + .28 * part;
        elbow.rotation.z = -s * (.26 * lift - .15 * part);
        hand.rotation.y += s * (1.12 * lift + .21 * part);
        hand.rotation.x = -.18 * lift + .3 * part;
        hand.rotation.z = s * (.12 * aim - .22 * part);
      } else {
        // X bends the elbow, Z abducts the arm and Y turns the palm.
        // The long casting sleeve is split at the elbow to clear the cuff.
        clavicle.rotation.z += s * .11 * lift;
        upper.rotation.z += s * (lead ? .16 * lift + .13 * aim : .22 * lift);
        upper.rotation.x += lead ? .09 * aim - (fire ? .98 : 1.32) * thrust - .23 * lift : -.28 * lift;
        upper.rotation.y = s * (-.22 * lift + (lead ? (fire ? -.31 : .19) : .1) * thrust);
        elbow.rotation.x -= lead
          ? 1.52 * lift + .29 * aim - (fire ? 1.15 : .82) * thrust + .11 * settle
          : 1.18 * lift + .17 * thrust;
        elbow.rotation.z = -s * (.11 * lift + (fire ? .22 : .03) * thrust);
        hand.rotation.y += s * (1.1 * lift - (lead ? .76 : .28) * thrust);
        hand.rotation.x = -.35 * lift + .21 * thrust;
        hand.rotation.z = s * (.25 * aim - .29 * thrust);
      }
      for (const [i, finger] of fingers.entries()) {
        const fan = (i === 0 ? -.62 : (i - 2.5) * .14) * lift;
        finger.root.rotation.x = fan;
        finger.root.rotation.z += s * (.29 * lift + .26 * thrust);
        finger.middle.rotation.z += s * (.16 * lift + .34 * thrust);
        finger.tip.rotation.z += s * (.1 * lift + .28 * thrust);
      }
    },
    follow(inverse: T.Matrix4) {
      change.multiplyMatrices(inverse, hand.matrixWorld);
      wrist.setFromMatrixPosition(change);
      palm.set(0, -40, 14).applyMatrix4(change);
      fingers.forEach(({ tip }, i) => {
        change.multiplyMatrices(inverse, tip.matrixWorld);
        tips[i].set(-s * 8, -10, 0).applyMatrix4(change);
      });
    },
  };
}
export type CastingHand = ReturnType<typeof arm>;

export function gesture(mesh: T.SkinnedMesh, id: string) {
  const fire = id === "cinder";
  const ritual = id === "moonveil" || id === "mothwitch";
  const { skeleton } = mesh;
  const head = skeleton.getBoneByName("Head")!, chest = skeleton.getBoneByName("Chest")!;
  const lock = skeleton.getBoneByName("Forelock");
  const plaits = skeleton.bones.filter(b => b.name.endsWith("Braid"));
  const right = arm(skeleton, -1, id), left = arm(skeleton, 1, id);
  const curls = skeleton.bones.filter(b => b.name.endsWith("Curl"));
  const drops = skeleton.bones.filter(b => b.name.endsWith("Earring"));
  const veil = skeleton.getBoneByName("VeilHem");
  const jaw = skeleton.getBoneByName("Jaw");
  const braids = skeleton.bones.filter(b => b.name.endsWith("Plait"));
  const inverse = new T.Matrix4();
  return {
    right, left,
    pose(t: number, age: number, action: number) {
      const charge = envelope(age, .01, 1.13, 1.7, 3.22);
      const draw = envelope(age, .05, 1.02, 1.07, 1.52);
      const send = envelope(age, 1.07, 1.48, 1.58, 2.76);
      head.rotation.y += (fire ? -.26 : -.19) * draw + .17 * send;
      head.rotation.x += .22 * draw + (fire ? .04 : -.26) * send;
      chest.rotation.x += -.07 * draw + .15 * send;
      chest.rotation.y = -.24 * draw + (fire ? .27 : .12) * send;
      if (lock) {
        lock.rotation.x = .036 * Math.sin(t * 2.8) - charge * (.65 + .08 * Math.cos(t * 8));
        lock.rotation.z = .05 * Math.sin(t * 2.3) - charge * .36;
      }
      plaits.forEach((braid, i) => {
        braid.rotation.z = .034 * Math.sin(t * 2.3 + i) + (i ? .1 : -.1) * draw - .12 * send;
        braid.rotation.x = -.38 * draw - .32 * send;
      });
      if (ritual) {
        chest.rotation.y = .14 * draw - .11 * send;
        head.rotation.x += .06 * draw + .15 * send;
        curls.forEach((curl, i) => {
          curl.rotation.z = .046 * Math.sin(2.1*t+i) + (i ? .24 : -.24) * charge;
          curl.rotation.x = .06 * Math.cos(2*t+i) + .29 * send;
        });
        drops.forEach((drop, i) => {
          drop.rotation.z = -.62 * head.rotation.z + .079 * Math.sin(t*3.2+i);
          drop.rotation.x = -head.rotation.x - chest.rotation.x + .042 * Math.sin(t*3.1);
        });
        if (veil) {
          veil.rotation.x = .026 * Math.sin(2.3*t) + .17 * charge;
          veil.rotation.z = .04 * Math.sin(1.25*t) + .14 * draw;
        }
      }
      if (jaw || braids.length) {
        head.rotation.y -= .12 * send;
        chest.rotation.x -= .12 * send;
        chest.rotation.y = .045 * (draw-send);
        if (jaw) jaw.rotation.x = .018 + (.16 + .036*Math.sin(t*9)) * charge;
        braids.forEach((plait, i) => {
          plait.rotation.z = (i ? 1 : -1) * (.028*Math.sin(2.2*t+i) + .14*charge);
          plait.rotation.x = -.02*Math.cos(t*2.37+i) - .084*draw;
        });
      }
      if (action) {
        const rise = envelope(age, .6, 1.41, 2.12, 2.98);
        const guard = action === 2;
        head.rotation.y += (guard ? -.13 : .15) * charge;
        head.rotation.x += (guard ? -.26 : .11) * rise;
        chest.rotation.y += (guard ? -.09 : .12) * rise;
        chest.rotation.x += (guard ? -.17 : .04) * rise;
      }
      right.pose(age, action);
      left.pose(age, action);
      mesh.updateMatrixWorld(true);
      inverse.copy(mesh.matrixWorld).invert();
      right.follow(inverse);
      left.follow(inverse);
      return charge;
    },
  };
}
