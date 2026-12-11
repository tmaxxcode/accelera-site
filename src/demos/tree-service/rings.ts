/*
  Growth-ring model shared by the 3D scene and the page diagram.
  One ring per growing season: RINGS = 40 means a 40-year-old sample. Returns cumulative radii (index 0 = pith,
  index RINGS = the last ring), scaled so the last ring ends at WOOD (the rest of the face is cambium and inner bark).
  stress 0 = even, healthy growth; stress 1 = the most recent years crowd together (drought, root damage, borer).
*/
export const RINGS = 40;
export const WOOD = 0.955;

export function ringRadii(stress = 0): number[] {
  const w: number[] = [];
  for (let k = 0; k < RINGS; k++) {
    const age = 0.42 + 0.58 * Math.exp(-k / 13); // young trees add the widest rings
    let env = 1 + 0.16 * Math.sin(k * 1.7) + 0.1 * Math.sin(k * 0.63 + 1);
    if (k >= 16 && k <= 18) env *= [0.62, 0.42, 0.55][k - 16]; // a dry stretch
    if (k === 9 || k === 24) env *= 1.4; // wet years
    if (k === 29) env *= 0.6;
    if (k >= 26) env *= 1 - stress * (0.3 + 0.55 * ((k - 26) / 13));
    w.push(age * env);
  }
  const total = w.reduce((a, b) => a + b, 0);
  const out = [0];
  for (let k = 0; k < RINGS; k++) out.push(out[k] + (w[k] / total) * WOOD);
  return out;
}
