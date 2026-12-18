import * as T from "three";

// Poses are additive to the breathing and gait in limbs.ts. The original
// idle rig only updates some axes, so explicitly clear the others.
export function limb(skeleton: T.Skeleton, sign: number, extra = false) {
  const side = (extra ? "Lower" : "") + (sign < 0 ? "Right" : "Left");
  const part = (name: string) => skeleton.getBoneByName(side + name)!;
  const collar = part("Clavicle"), upper = part("UpperArm"), elbow = part("Forearm"), hand = part("Hand");
  const fingers = skeleton.bones.filter(b => ["Finger", "Knuckle", "Tip"].some(k => b.name.startsWith(side + k)));
  const grip = new T.Vector3(), transform = new T.Matrix4();
  const lantern = sign < 0 && !extra ? skeleton.getBoneByName("Lantern") : null;
  const pendulum = new T.Quaternion();
  const swing = new T.Euler();
  return {
    grip,
    reset() {
      upper.rotation.y = elbow.rotation.z = hand.rotation.x = hand.rotation.z = 0;
      if (lantern) lantern.rotation.x = lantern.rotation.y = 0;
    },
    lift(amount: number, reach: number, bend: number, spread: number, yaw = 0, palm = 0, grasp = 0) {
      collar.rotation.z += sign * .05 * amount;
      upper.rotation.x -= reach * amount;
      upper.rotation.z += sign * spread * amount;
      upper.rotation.y += sign * yaw * amount;
      elbow.rotation.x -= bend * amount;
      hand.rotation.y += sign * palm * amount;
      hand.rotation.x -= .16 * amount;
      for (const finger of fingers) {
        const thumb = finger.name.endsWith("0");
        finger.rotation.z -= sign * grasp * amount * (thumb ? -.29 : .55);
      }
    },
    follow(inverse: T.Matrix4, t: number, lift: number) {
      transform.multiplyMatrices(inverse, hand.matrixWorld);
      grip.set(0, -39, 10).applyMatrix4(transform);
      if (lantern) {
        // Let the carrying loop swing under gravity as the wrist turns.
        swing.set(.09 * lift * Math.sin(t * 3.9), 0, .035 * Math.sin(t * 1.8 + .5) + .15 * lift * Math.sin(t * 3));
        lantern.quaternion.setFromRotationMatrix(transform).invert().multiply(pendulum.setFromEuler(swing));
        lantern.updateMatrixWorld(true);
      }
    },
  };
}
