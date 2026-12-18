import * as T from "three";

// Time in seconds from the player's gesture. The right hand leads, the
// left follows a fraction later. All transforms have a defined rest pose
// so changing outfits mid-cast or pausing animation cannot leave drift.
export const release = 1.34;
export const duration = 3.3;
export const ease = T.MathUtils.smoothstep;
export function envelope(age: number, start: number, peak: number, hold: number, end: number) {
  return ease(age, start, peak) * (1 - ease(age, hold, end));
}

function arm(skeleton: T.Skeleton, s: number) {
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
    pose(age: number, fire: boolean) {
      const lead = s < 0;
      const lift = envelope(age, lead ? 0 : .17, lead ? .96 : 1.18, 1.77, 3.1);
      const aim = envelope(age, .09, 1.04, 1.08, release + .1);
      const thrust = envelope(age, 1.1, 1.46, 1.59, 2.52);
      const settle = envelope(age, 1.55, 1.91, 1.96, 2.88);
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

export function gesture(mesh: T.SkinnedMesh, fire: boolean) {
  const { skeleton } = mesh;
  const head = skeleton.getBoneByName("Head")!, chest = skeleton.getBoneByName("Chest")!;
  const lock = skeleton.getBoneByName("Forelock");
  const plaits = skeleton.bones.filter(b => b.name.endsWith("Braid"));
  const right = arm(skeleton, -1), left = arm(skeleton, 1);
  const inverse = new T.Matrix4();
  return {
    right, left,
    pose(t: number, age: number) {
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
      right.pose(age, fire);
      left.pose(age, fire);
      mesh.updateMatrixWorld(true);
      inverse.copy(mesh.matrixWorld).invert();
      right.follow(inverse);
      left.follow(inverse);
      return charge;
    },
  };
}
