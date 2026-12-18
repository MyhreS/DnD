import * as T from "three";

type Point = [number, number, number];
type Ring = [height: number, depth: number, radius: number, thickness: number];

// All parts share one draw. The mark attribute carries a region, distance
// along a feather, signed distance from its shaft and the feather index.
export function plumage(fire: boolean) {
  const positions: number[] = [], marks: number[] = [], faces: number[] = [];
  function vertex(point: Point, mark: number[], row: number, col: number, stride: number) {
    const n = positions.length / 3;
    positions.push(...point);
    marks.push(...mark);
    if (row && col) faces.push(n-stride-1,n-stride,n, n,n-1,n-stride-1);
  }
  function body(region: number, x: number, rings: Ring[]) {
    rings.forEach(([y,z,r,d],i) => {
      for (let j=0; j<=24; j++) {
        const a = j*Math.PI/12;
        vertex([x + r*Math.cos(a),y,z + d*Math.sin(a)], [region,i/(rings.length-1),j/12,0],i,j,25);
      }
    });
  }
  function feather(region: number, i: number, root: Point, bend: Point, tip: Point, width: number) {
    const dx = tip[0]-root[0], dy = tip[1]-root[1];
    const length = Math.hypot(dx,dy);
    for (let k=0; k<=14; k++) {
      const u = k/14, v = 1-u;
      const along = (axis: number) => v*v*root[axis] + 2*u*v*bend[axis] + u*u*tip[axis];
      const r = width*(Math.sin(u*Math.PI)**.65*(.8+.34*u) + v*.17);
      for (let j=0; j<=6; j++) {
        const side = (j-3)/3;
        const w = r * side;
        vertex([along(0)-w*dy/length, along(1)+w*dx/length, along(2)+r*(.34-.34*side*side)],
          [region,u,side,i],k,j,7);
      }
    }
  }
  body(0,0,[
    [-64,-23,.1,.1],[-49,-16,13,11],[-29,-9,23,19],[-6,1,29,23],
    [11,6,28,25],[26,9,22,19],[39,13,15,14],[47,18,14,15],
    [54,22,17,19],[65,21,19,18],[73,17,16,15],[79,17,9,8],[81,16,.1,.1],
  ]);
  body(5,0,[[47,51,.1,.1],[55,45,6,9],[61,40,9,14],[66,36,8,7],[68,35,.1,.1]]);
  for (const s of [-1,1]) {
    body(4,s*11.8,[[61,35,1,1],[64,35,4,4],[67,35,4,4],[69,34,1,1]]);
    // Long primary feathers unfold from the wrist, secondaries from
    // the elbow. Staggering the quills keeps the edges distinct in flight.
    for (let i=0; i<10; i++) {
      const u = i/9;
      const x = 210 + 16*Math.sin(4*u) - 65*u*u;
      feather(1,i,[s*(82-29*u),42-32*u,-11],
        [s*(166-34*u),62-73*u,-20+i], [s*x,128-161*u,-47+34*u],13+i*.44);
    }
    for (let i=0; i<8; i++) {
      const u = i/7;
      feather(1,10+i,[s*(65-54*u),31-18*u,-8],
        [s*(119-83*u),10-37*u,-12+i], [s*(123-94*u),-42-28*u,-22-19*u],16-u*4);
    }
    // Two rows of coverts over the attachment of the flight feathers.
    for (let i=0; i<11; i++) {
      const u = i/10;
      const x = 147-124*u;
      feather(2,i,[s*(x*.59),47-32*u,-6],
        [s*(x*.96),73-70*u,6], [s*(x+24),61-125*u+22*u*u,-12+i],11);
      feather(2,11+i,[s*(9+66*(1-u)),24+20*(1-u),3],
        [s*(x*.71),51-35*u,18],[s*x,65-82*u,5+u*10],12.6);
    }
    feather(2,23,[s*15,20,4],[s*64,71,0],[s*146,68,-4],13);
    for (let i=0; i<4; i++) {
      feather(6,i,[s*7,71,25],[s*(13+4*i),84,-6],[s*(18+8*i),fire?107-6*i:76-4*i,-24-i*4],6);
      feather(6,i+5,[s*7,24-i*7,20],[s*(26-i),11-i*7,29],[s*(14-i*2),-14-i*9,19],7);
    }
  }
  for (let i=-3; i<=3; i++) {
    const d = Math.abs(i);
    const length = fire ? 228-35*d : 129-8*d;
    feather(3,i,[i*2,-28,-16],[i*15,-89,-44],[i*(fire?34:17),-length,-100+d*13],12);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  mesh.setAttribute("mark",new T.Float32BufferAttribute(marks,4));
  mesh.setIndex(faces);
  mesh.computeVertexNormals();
  return mesh;
}
