import type { Costume } from "../costume";
import type { Joint, Ring, Tailor } from "../tailor";
import { tuckSleeves } from "../trimmings";

// Both coats split over the greaves. Frostthorn's two cuts step up to
// expose a blue lining. Bonecaller's long stole falls almost to the stone.
export function tabards({ loft, joint }: Tailor, fit: Costume, winter: boolean, body: Joint[]) {
  const [chest, spine, hips] = body;
  const { waist, depth, span, train, hem } = fit;
  const belt = fit.belt!;
  const mantle = joint("Mantle", hips, 0, 213, -34);
  const skirt = joint("Train", mantle, 0, 422, -72);
  const tail = joint("Hem", skirt, 0, 716, -95);
  const cloth = [mantle, skirt, tail];
  const w = winter ? 91 : 102;
  loft(body, [
    [163,0,34,41], [183,0,49,52], [197,0,77,64], [221,0,w,depth],
    [246,0,w*.98,depth+6,5], [267,0,w*.95,depth+8,6], [282,0,w*.9,depth+5,6],
    [316,0,waist+8,depth+1,3], [351,0,waist,depth-6],
    [belt,0,waist,depth-3], [420,0,waist+13,depth], [446,0,waist+18,depth+3],
    [473,0,waist+16,depth], [502,0,waist,depth-7],
  ], { sides: 100, linedBodice: true, folds: .018, metal: .38 });
  loft([chest], [[160,0,44,44,3], [163,0,45,46,3],[168,0,41,45,3],
    [193,0,37,51], [213,0,57,69], [232,0,76,78]], {
    metal: .58, sides: 76, gap: .06,
    shape(p,a,i) { p.y += (winter ? 23 : 7)*Math.max(0,Math.cos(a))**6*(1-i/6); },
  });

  // Curved ribs stand out from the black tabard beneath the soul gem.
  if (!winter) {
    for (const s of [-1,1]) for (let j=0; j<6; j++) {
      const y = 241+j*18;
      const arch: Ring[] = [];
      for (let i=0; i<=14; i++) {
        const u = i/14, radius = 4+2*Math.sin(Math.PI*u);
        arch.push([y+(14+j*2)*Math.sin(u*3) - 11*u, s*(12+u*(67-2*j)),
          radius, radius, 92 - 36*u*u - Math.max(0,j-2)*4]);
      }
      loft([chest, spine], arch, { sides: 14, detail: 1, metal: .27 });
    }
  }
  const jewel = (chain: Joint[], x: number, y: number, z: number, r: number, d: number) => {
    loft(chain, [[y-r,x,1,1,z], [y-r*.46,x,r*.52,d*.81,z+2], [y,x,r*.74,d,z+2],
      [y+r*.5,x,r*.49,d*.86,z+2], [y+r,x,1,1,z]], { sides: 10, metal: .87, detail: 1 });
  };
  jewel([chest], winter ? 2 : 0, winter ? 250 : 274, winter ? 83 : 97, winter ? 23 : 25, 14);
  const coat: Ring[] = [], lining: Ring[] = [];
  for (let i = 0; i<=38; i++) {
    const u = i/38;
    const y = belt-7 + u*(hem-belt+7);
    const r = waist+3 + (span-waist-3)*u**.78;
    const f = depth + 36*u, b = depth + (train-depth)*u;
    coat.push([y,0,r,(f+b)/2,(f-b)/2]);
    lining.push([y,0,r*.91,(f+b)/2-11,(f-b)/2]);
  }
  for (const [j, rows] of [coat,lining].entries()) {
    loft(cloth, rows, {
      layer: "mantle", sides: 154, folds: winter ? .052 : .068,
      aperture: i => .18 - j*.15 + (.47 - j*.14)*i/38,
      shape(p,a,i) {
        const u = i/38, side = Math.abs(Math.sin(a)), front = Math.max(0,Math.cos(a));
        const taper = front**4*(winter ? 221 : 79);
        const cut = winter ? 72*side**5 + 13*Math.cos(6*a) : 36*Math.sin(7*a)**2;
        p.y -= u**4 * (taper+cut+(1-j)*26+6*Math.sin(17*a));
        tuckSleeves(p, fit);
      },
    });
  }
  loft([spine], [[belt-18,0,waist+2,depth], [belt-16,0,waist+6,depth+4],
    [belt-10,0,waist+5,depth+3], [belt+10,0,waist+6,depth+4],
    [belt+16,0,waist+9,depth+6], [belt+18,0,waist+7,depth+3]], {
    sides: 84, metal: .69, shape(p,a) { p.y += (winter ? 13 : 3)*Math.cos(a)**6; },
  });
  jewel([spine],0,belt+(winter ? 10 : 0),depth+6,20,8);
  if (winter) {
    loft([hips], [[395,63,8,9,59], [420,77,21,27,63], [468,86,23,31,65],
      [501,89,26,32,65], [550,88,22,28,68], [591,84,16,21,76], [632,81,4,9,84]],
    { folds: .16, detail: .95, sides: 60 });
    jewel([hips],38,473,98,24,11);
  } else {
    // A split apron, chained reliquary and the narrow centre panel.
    for (const s of [-1,1]) loft(cloth, [
      [385,33*s,33,8,80], [446,39*s,41,11,92], [560,52*s,50,10,101],
      [641,59*s,51,9,107], [716,64*s,48,7,111],
    ], { detail: 1, sides: 46, folds: .07, shape(p,a,i) { p.y += i*(13*s*Math.sin(a)-8); } });
    loft(cloth, [[390,0,12,6,81],[485,0,16,7,91],[697,0,18,6,107],
      [871,0,15,7,115],[891,0,1,3,114]], { detail: 1, sides: 40, metal: .23 });
    loft([hips], [[459,60,2,2,98],[484,60,4,4,102],[499,61,17,13,104],
      [546,61,16,14,101],[562,61,19,16,104],[576,61,1,3,109]],
    { detail: 1, sides: 12, metal: .85 });
  }
  return { skirt, tail };
}
