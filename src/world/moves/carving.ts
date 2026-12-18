import * as T from "three";

type Vertex = [number, number, number];
type Point = [number, number];
export const brass = 0xd99d4c, gilt = 0xffdc90, steel = 0xc9d6ed, iron = 0x48516a, leather = 0x662c22;

// Bake small solid fittings into one indexed, vertex-coloured draw per
// moving part. Brass filigree, rivets and the leather grip can all share
// the chapel lighting. Temporary primitives never reach the renderer.
export function carving() {
  const vertices: number[] = [], normals: number[] = [], colours: number[] = [], faces: number[] = [];
  function add(g: T.BufferGeometry, colour: number, x = 0, y = 0, z = 0, tilt = 0) {
    if (tilt) g.rotateZ(tilt);
    const c = new T.Color(colour);
    const { position: p, normal: n } = g.attributes;
    const offset = vertices.length / 3;
    for (let i = 0; i < p.count; i++) {
      vertices.push(x + p.getX(i), y + p.getY(i), z + p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      colours.push(c.r, c.g, c.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) faces.push(g.index.getX(i) + offset);
    else for (let i = 0; i < p.count; i++) faces.push(i + offset);
    g.dispose();
  }
  return {
    add,
    panel(points: Point[], colour: number, depth = 4, z = 0, bevel = 1) {
      const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
      add(new T.ExtrudeGeometry(shape, {
        depth, bevelEnabled: bevel > 0, bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel,
      }), colour, 0, 0, z - depth / 2);
    },
    shaft(r: number, from: number, to: number, colour: number, tip = r) {
      add(new T.CylinderGeometry(tip, r, to - from, 16), colour, 0, (from + to) / 2);
    },
    bead(x: number, y: number, z: number, r: number, colour: number) {
      add(new T.IcosahedronGeometry(r, 1), colour, x, y, z);
    },
    inset(radius: number, tube: number, z: number, colour: number) {
      add(new T.TorusGeometry(radius, tube, 6, 48), colour, 0, 0, z);
    },
    cord(path: Vertex[], radius: number, colour: number) {
      const curve = new T.CatmullRomCurve3(path.map(p => new T.Vector3(...p)));
      add(new T.TubeGeometry(curve, path.length * 4, radius, 7, false), colour);
    },
    finish() {
      const geo = new T.BufferGeometry();
      for (const [key, data] of Object.entries({ position: vertices, normal: normals, color: colours }))
        geo.setAttribute(key, new T.Float32BufferAttribute(data, 3));
      geo.setIndex(faces);
      return geo;
    },
  };
}

// Each equipped figure keeps only the pieces it has actually used.
export function equipment(parent: T.Object3D) {
  const pool = new Map<string, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>>();
  const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: .41, metalness: .38 });
  return {
    show(name: string, make: () => T.BufferGeometry, p: T.Vector3, size: number) {
      let item = pool.get(name);
      if (!item) {
        item = new T.Mesh(make(), surface);
        item.name = name;
        pool.set(name, item);
        parent.add(item);
      }
      item.visible = size > .004;
      item.position.copy(p);
      item.scale.setScalar(size);
      item.rotation.set(0, 0, 0, "ZYX");
      return item;
    },
    batch(name: string, make: () => T.BufferGeometry, size: number) {
      let group = pool.get(name);
      if (!(group instanceof T.InstancedMesh)) {
        const mesh = new T.InstancedMesh(make(), surface, size);
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.name = name;
        mesh.frustumCulled = false;
        parent.add(mesh);
        pool.set(name, mesh);
        group = mesh;
      }
      const parts = group as T.InstancedMesh;
      parts.visible = true;
      parts.count = 0;
      parts.instanceMatrix.needsUpdate = true;
      return parts;
    },
    hide() {
      for (const prop of pool.values()) prop.visible = false;
    },
    dispose() {
      for (const prop of pool.values()) {
        prop.removeFromParent();
        if (prop instanceof T.InstancedMesh) prop.dispose();
        prop.geometry.dispose();
      }
      pool.clear();
      surface.dispose();
    },
  };
}

export type Equipment = ReturnType<typeof equipment>;
