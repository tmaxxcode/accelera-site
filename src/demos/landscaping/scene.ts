/*
  Birchwood Grounds: a floating yard diorama (lawn, paver path, edged bed, birch, shrubs, a section of house wall),
  built like an architectural model. One season value S (0 summer → 1 winter, path cleared) drives everything:
  leaves turn (S .04–.28), fall (.22–.5), snow builds (.46–.72), a pusher clears the path (.72–.97).
  S comes from scroll across the pinned hero, or from the season scrubber (window event 'demo:season', detail
  {value}) until the visitor scrolls again. The scene reports S back with 'demo:season-state'.
  Grass blades and leaves are instanced; wind, pointer bend, leaf fall and snow depth all run in vertex shaders.
*/
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const rng = (a: number) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pathX = (z: number) => -1.0 + 0.5 * Math.sin((z + 2.5) * 0.75);
const BED = { x: 1.5, z: -0.1, rx: 1.3, rz: 1.05 };
const bedR = (th: number) => 1 + 0.1 * Math.sin(3 * th) + 0.07 * Math.cos(2 * th + 1);
const inBed = (x: number, z: number, m = 0) => {
  const dx = x - BED.x;
  const dz = z - BED.z;
  const th = Math.atan2(dz / BED.rz, dx / BED.rx);
  return Math.hypot(dx / BED.rx, dz / BED.rz) < bedR(th) + m;
};

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.05, envIntensity: 0.85 });
  const { THREE, scene, camera, renderer } = st;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const R = rng(7);
  const tmp = new THREE.Object3D();
  const col = (h: number) => new THREE.Color(h);

  const root = new THREE.Group();
  scene.add(root);
  const dio = new THREE.Group();
  root.add(dio);

  const std = (c: number, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const mark = (m: InstanceType<typeof THREE.Mesh>, cast = true, recv = true) => {
    m.castShadow = cast;
    m.receiveShadow = recv;
    return m;
  };

  // ---------- Slab: turf, topsoil, subsoil, stone, base plate (cross-section on every side) ----------
  const turfMat = std(0x6b9644, 0.9);
  const layers: [number, number, number][] = [
    [0.12, 0, 0x6b9644],
    [0.38, -0.12, 0x4c3a2a],
    [0.35, -0.5, 0x7b6a55],
    [0.3, -0.85, 0x9a968b],
  ];
  layers.forEach(([h, y, c], i) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(6, h, 6, 3, 0.02), i === 0 ? turfMat : std(c, 0.95));
    m.position.y = y - h / 2;
    dio.add(mark(m, false, true));
  });
  const plate = new THREE.Mesh(new RoundedBoxGeometry(6.16, 0.07, 6.16, 3, 0.03), new THREE.MeshPhysicalMaterial({ color: 0x2b3329, roughness: 0.4, metalness: 0.6, clearcoat: 0.5 }));
  plate.position.y = -1.185;
  dio.add(plate);
  // stones in the section faces
  const stoneGeo = new THREE.IcosahedronGeometry(1, 1);
  const stones = new THREE.InstancedMesh(stoneGeo, std(0xb4b0a4, 0.9), 90);
  for (let i = 0; i < 90; i++) {
    const side = i % 4;
    const u = (R() - 0.5) * 5.8;
    const y = -0.5 - R() * 0.62;
    const s = 0.03 + R() * 0.07;
    const o = 3.0;
    tmp.position.set(side === 0 ? u : side === 1 ? o : side === 2 ? -u : -o, y, side === 0 ? o : side === 1 ? u : side === 2 ? -o : -u);
    tmp.scale.set(s * 1.5, s * 0.7, s);
    tmp.rotation.set(R() * 3, R() * 3, R() * 3);
    tmp.updateMatrix();
    stones.setMatrixAt(i, tmp.matrix);
  }
  dio.add(stones);

  // ---------- Pavers (instanced) ----------
  const pav = new THREE.InstancedMesh(new RoundedBoxGeometry(0.34, 0.07, 0.31, 2, 0.015), std(0xc2bdb0, 0.8), 56);
  pav.castShadow = pav.receiveShadow = true;
  let pi = 0;
  const c3 = new THREE.Color();
  for (let z = -2.28; z < 2.95 && pi < 56; z += 0.36) {
    const dz = 0.01;
    const tx = (pathX(z + dz) - pathX(z)) / dz;
    const ang = Math.atan2(tx, 1);
    for (const o of [-0.19, 0.19]) {
      tmp.position.set(pathX(z) + Math.cos(ang) * o, 0.03, z - Math.sin(ang) * o);
      tmp.rotation.set(0, ang + (R() - 0.5) * 0.05, 0);
      tmp.scale.set(1, 1, 1);
      tmp.updateMatrix();
      pav.setMatrixAt(pi, tmp.matrix);
      pav.setColorAt(pi++, c3.setScalar(0.88 + R() * 0.2));
    }
  }
  pav.count = pi;
  dio.add(pav);

  // ---------- Bed: mulch slab, steel edging, mulch chips ----------
  const blob = (k: number, steps = 64) => {
    const pts: InstanceType<typeof THREE.Vector2>[] = [];
    for (let i = 0; i < steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      const r = bedR(th) * k;
      pts.push(new THREE.Vector2(BED.x + Math.cos(th) * BED.rx * r, -(BED.z + Math.sin(th) * BED.rz * r)));
    }
    return pts;
  };
  const bedShape = new THREE.Shape(blob(1));
  const mulch = new THREE.Mesh(new THREE.ExtrudeGeometry(bedShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 4 }), std(0x3a2b20, 1));
  mulch.rotation.x = -Math.PI / 2;
  mulch.position.y = -0.005;
  dio.add(mark(mulch, false, true));
  const edge = new THREE.Shape(blob(1.03));
  edge.holes.push(new THREE.Path(blob(1.003).reverse()));
  const edging = new THREE.Mesh(new THREE.ExtrudeGeometry(edge, { depth: 0.12, bevelEnabled: false, curveSegments: 4 }), new THREE.MeshStandardMaterial({ color: 0x3b433b, roughness: 0.35, metalness: 0.85 }));
  edging.rotation.x = -Math.PI / 2;
  edging.position.y = -0.02;
  dio.add(mark(edging, true, true));
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.02, 0.025), std(0x5a4330, 1), 700);
  let ci = 0;
  while (ci < 700) {
    const x = BED.x + (R() * 2 - 1) * BED.rx;
    const z = BED.z + (R() * 2 - 1) * BED.rz;
    if (!inBed(x, z, -0.08)) continue;
    tmp.position.set(x, 0.07, z);
    tmp.rotation.set((R() - 0.5) * 0.6, R() * 6.3, (R() - 0.5) * 0.6);
    tmp.scale.setScalar(0.7 + R() * 0.8);
    tmp.updateMatrix();
    chips.setMatrixAt(ci, tmp.matrix);
    chips.setColorAt(ci++, c3.setScalar(0.6 + R() * 0.7));
  }
  dio.add(chips);

  // ---------- Shrubs (displaced icospheres with snow caps) ----------
  const shrubGeo = (() => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 4));
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.x * 2.1) * 0.5 + Math.sin(v.y * 9 + v.z * 7) * 0.25;
      v.multiplyScalar(1 + n * 0.11);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  })();
  const capGeo = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, 1.05);
  const snowMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f8fb, roughness: 0.85, sheen: 0.5, sheenColor: col(0x9cc3d5) });
  const shrubs: { m: InstanceType<typeof THREE.Mesh>; cap: InstanceType<typeof THREE.Mesh>; c: InstanceType<typeof THREE.Color> }[] = [];
  const addShrub = (x: number, z: number, r: number, c: number) => {
    const mat = std(c, 0.95);
    const m = mark(new THREE.Mesh(shrubGeo, mat));
    m.scale.set(r, r * 0.78, r);
    m.position.set(x, r * 0.62, z);
    m.rotation.y = R() * 6;
    dio.add(m);
    const cap = new THREE.Mesh(capGeo, snowMat);
    cap.position.copy(m.position);
    cap.position.y += r * 0.03;
    cap.receiveShadow = true;
    dio.add(cap);
    shrubs.push({ m, cap, c: col(c) });
  };
  addShrub(0.65, 0.45, 0.34, 0x4d7440);
  addShrub(1.0, 0.75, 0.27, 0x5b8247);
  addShrub(2.35, 0.62, 0.36, 0x436a3d);
  addShrub(2.05, 0.2, 0.22, 0x5b8247);
  addShrub(0.5, -0.8, 0.3, 0x436a3d);
  addShrub(-2.25, -2.0, 0.34, 0x4d7440);
  addShrub(-0.2, -2.1, 0.3, 0x436a3d);
  addShrub(0.25, -2.05, 0.2, 0x5b8247);

  // Perennials: blade tufts and small blooms in the bed (they fade by fall)
  const bloomGeo = new THREE.SphereGeometry(0.035, 10, 8);
  const blooms = new THREE.InstancedMesh(bloomGeo, std(0xf0e6b8, 0.6), 34);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.006, 1, 5), std(0x4f7a3f, 0.9), 34);
  const bloomPos: InstanceType<typeof THREE.Vector3>[] = [];
  while (bloomPos.length < 34) {
    const x = BED.x + (R() * 2 - 1) * BED.rx;
    const z = BED.z + (R() * 2 - 1) * BED.rz;
    if (!inBed(x, z, -0.2) || Math.hypot(x - 1.9, z + 0.55) < 0.3) continue;
    bloomPos.push(new THREE.Vector3(x, 0.2 + R() * 0.28, z));
  }
  dio.add(blooms, stems);

  // ---------- Birch: three leaning trunks, bark marks, branches ----------
  const bark = std(0xefece2, 0.8);
  const mark2 = std(0x2a2a26, 0.9);
  const twig = std(0xcfc8bb, 0.85);
  const trunks = [
    { x: 1.95, z: -0.72, h: 2.5, lx: 0.07, lz: -0.04 },
    { x: 2.25, z: -0.45, h: 2.15, lx: 0.1, lz: 0.05 },
    { x: 1.62, z: -0.42, h: 2.3, lx: -0.08, lz: 0.03 },
  ];
  const leafCenters: InstanceType<typeof THREE.Vector3>[] = [];
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.012, 0.02), mark2, 140);
  let mi = 0;
  trunks.forEach((t) => {
    const g = new THREE.Group();
    g.position.set(t.x, 0.03, t.z);
    g.rotation.set(t.lz, 0, -t.lx);
    g.updateMatrix();
    const tr = mark(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.06, t.h, 14), bark));
    tr.position.y = t.h / 2;
    g.add(tr);
    for (let i = 0; i < 46 && mi < 140; i++) {
      const y = 0.1 + R() * (t.h * 0.78);
      const r = 0.06 - 0.032 * (y / t.h);
      const a = R() * 6.28;
      tmp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      tmp.rotation.set(0, -a + Math.PI / 2, 0);
      tmp.scale.set(0.5 + R() * 0.9, 1, 1);
      tmp.updateMatrix();
      tmp.matrix.premultiply(g.matrix);
      marks.setMatrixAt(mi++, tmp.matrix);
    }
    for (let b = 0; b < 8; b++) {
      const y0 = t.h * (0.5 + R() * 0.45);
      const a = R() * 6.28;
      const len = 0.45 + R() * 0.45 + (1 - y0 / t.h) * 0.4;
      const p0 = new THREE.Vector3(0, y0, 0);
      const p1 = new THREE.Vector3(Math.cos(a) * len * 0.45, y0 + len * 0.28, Math.sin(a) * len * 0.45);
      const p2 = new THREE.Vector3(Math.cos(a) * len, y0 + len * 0.62, Math.sin(a) * len);
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      const tube = mark(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.011, 5), twig), true, false);
      g.add(tube);
      for (let k = 0; k < 8; k++) {
        const q = curve.getPoint(0.35 + R() * 0.65);
        const wp = q.clone().applyMatrix4(g.matrix);
        leafCenters.push(wp.add(new THREE.Vector3((R() - 0.5) * 0.4, (R() - 0.3) * 0.4, (R() - 0.5) * 0.4)));
      }
    }
    dio.add(g);
    g.updateMatrix();
  });
  marks.count = mi;
  dio.add(marks);
  // top up the canopy with a ring of leaves around each crown so it reads full
  trunks.forEach((t) => {
    for (let i = 0; i < 300; i++) {
      const u = R() * 6.28;
      const v = Math.acos(2 * R() - 1);
      const rr = 0.55 + R() * 0.3;
      leafCenters.push(new THREE.Vector3(t.x + t.lx * 9 + Math.sin(v) * Math.cos(u) * rr, t.h * 0.78 + Math.cos(v) * rr * 0.85, t.z + Math.sin(v) * Math.sin(u) * rr));
    }
  });

  // ---------- Leaves (instanced; turn, fall and settle in the shader) ----------
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.07);
  leafShape.bezierCurveTo(0.065, -0.04, 0.065, 0.04, 0, 0.09);
  leafShape.bezierCurveTo(-0.065, 0.04, -0.065, -0.04, 0, -0.07);
  const LEAVES = leafCenters.length;
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(leafShape, 4), std(0xffffff, 0.7), LEAVES);
  const aR = new Float32Array(LEAVES * 4);
  for (let i = 0; i < LEAVES; i++) {
    const c = leafCenters[i];
    tmp.position.copy(c);
    tmp.rotation.set(0, 0, 0);
    tmp.scale.setScalar(1);
    tmp.updateMatrix();
    leaves.setMatrixAt(i, tmp.matrix);
    let gx = 0;
    let gz = 0;
    for (let k = 0; k < 24; k++) {
      const a = R() * 6.28;
      const d = Math.sqrt(R()) * 1.7;
      gx = trunks[0].x + 0.1 + Math.cos(a) * d;
      gz = trunks[0].z + Math.sin(a) * d;
      if (Math.abs(gx) < 2.85 && gz > -2.35 && gz < 2.85 && Math.abs(gx - pathX(gz)) > 0.62) break;
    }
    aR.set([R(), gx - c.x, gz - c.z, R()], i * 4);
  }
  leaves.geometry.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 4));
  leaves.frustumCulled = false;
  const uFall = { value: 0 };
  const uTurn = { value: 0 };
  const uSnow = { value: 0 };
  const uTime = { value: 0 };
  const uPtr = { value: new THREE.Vector3(0, 0, 0) };
  const uPlowZ = { value: -3 };
  const leafMat = leaves.material as InstanceType<typeof THREE.MeshStandardMaterial>;
  leafMat.side = THREE.DoubleSide;
  leafMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uFall, uTurn, uGreen: { value: col(0x5f8d3b) }, uGold: { value: col(0xd9b13f) }, uRust: { value: col(0xb4592a) } });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aR; uniform float uFall; uniform float uTurn; uniform vec3 uGreen; uniform vec3 uGold; uniform vec3 uRust;
        varying vec3 vLC; mat3 gR; float gT;
        mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
        mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
        mat3 rotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        gT = clamp((uFall - aR.x * 0.7) / 0.3, 0.0, 1.0);
        float fl = smoothstep(0.7, 1.0, gT);
        float tum = (1.0 - fl) * sin(gT * 3.14159) * 5.0 * (aR.w - 0.5);
        gR = rotY(aR.x * 6.283 + gT * 3.0 * (aR.w - 0.5)) * rotX(mix(aR.w * 1.2 - 0.6, -1.5708, fl)) * rotZ(tum);
        objectNormal = gR * vec3(0.0, 0.0, 1.0);
        float tp = clamp(uTurn * 1.4 - aR.x * 0.4, 0.0, 1.0);
        vec3 lc = mix(uGreen, uGold, smoothstep(0.0, 0.5, tp));
        lc = mix(lc, uRust, smoothstep(0.5, 1.0, tp) * fract(aR.x * 7.0));
        vLC = lc * (0.85 + aR.x * 0.3);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 c0 = instanceMatrix[3].xyz;
        vec3 pr = gR * (position * (0.8 + aR.x * 0.6));
        float te = gT * gT * (3.0 - 2.0 * gT);
        vec3 gp = vec3(c0.x + aR.y, 0.02 + aR.w * 0.01, c0.z + aR.z);
        vec3 mid = mix(c0, gp, vec3(te, pow(gT, 1.4), te));
        float sw = sin(gT * 3.14159) * (1.0 - smoothstep(0.7, 1.0, gT)) * 0.18;
        mid.x += sin(gT * 9.0 + aR.x * 20.0) * sw;
        mid.z += cos(gT * 7.0 + aR.x * 13.0) * sw;
        vec3 transformed = pr + (mid - c0);`,
      );
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLC;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vLC;');
  };
  dio.add(leaves);

  // ---------- Grass blades (instanced; wind, pointer bend, buried by snow) ----------
  const BLADES = 9000;
  const bladeGeo = new THREE.PlaneGeometry(0.03, 1, 1, 3);
  bladeGeo.translate(0, 0.5, 0);
  {
    const p = bladeGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) * 0.9));
  }
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x6b9644, roughness: 0.85, side: THREE.DoubleSide });
  grassMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime, uSnow, uPtr });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uSnow; uniform vec3 uPtr; varying float vH;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vH = position.y;
        vec3 bp = instanceMatrix[3].xyz;
        float ph = bp.x * 3.1 + bp.z * 2.3;
        float w = sin(uTime * 1.6 + ph) * 0.04 + sin(uTime * 2.7 + ph * 1.7) * 0.018;
        vec2 d = bp.xz - uPtr.xy; float dl = length(d); vec2 dn = d / max(dl, 0.001);
        float push = uPtr.z * smoothstep(1.0, 0.0, dl) * 0.3;
        float lx = dot(vec3(dn.x, 0., dn.y), normalize(instanceMatrix[0].xyz));
        float lz = dot(vec3(dn.x, 0., dn.y), normalize(instanceMatrix[2].xyz));
        float k = vH * vH;
        transformed.x += (w + lx * push) * k;
        transformed.z += lz * push * k;
        transformed.y *= (1.0 - 0.78 * uSnow);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vH; uniform float uSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.5, 1.15, vH);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 0.97), uSnow * (vH * 0.6 + 0.4) * 0.9);');
  };
  const blades = new THREE.InstancedMesh(bladeGeo, grassMat, BLADES);
  blades.receiveShadow = true;
  blades.frustumCulled = false;
  {
    let n = 0;
    while (n < BLADES) {
      const x = (R() * 2 - 1) * 2.88;
      const z = -2.5 + R() * 5.38;
      if (Math.abs(x - pathX(z)) < 0.6 || inBed(x, z, 0.06) || (z < -2.2 && x < 0.9) || (x < -2.4 && z < -0.6)) continue;
      tmp.position.set(x, 0, z);
      tmp.rotation.set(0, R() * 6.28, (R() - 0.5) * 0.25);
      tmp.scale.set(1, 0.14 + R() * 0.16, 1);
      tmp.updateMatrix();
      blades.setMatrixAt(n, tmp.matrix);
      blades.setColorAt(n++, c3.setScalar(0.75 + R() * 0.4));
    }
  }
  dio.add(blades);

  // ---------- House corner: siding, foundation, door, window, roof ----------
  const house = new THREE.Group();
  dio.add(house);
  const siding = std(0xe4e3d8, 0.7);
  const trim = std(0xf6f6f0, 0.5);
  const found = std(0x8f8d84, 0.95);
  const wall = new THREE.Mesh(new RoundedBoxGeometry(3.9, 2.4, 0.2, 2, 0.01), std(0xd8d7cb, 0.8));
  wall.position.set(-1.05, 1.5, -2.8);
  house.add(mark(wall));
  const side = new THREE.Mesh(new RoundedBoxGeometry(0.2, 2.4, 2.2, 2, 0.01), std(0xd8d7cb, 0.8));
  side.position.set(-2.9, 1.5, -1.9);
  house.add(mark(side));
  const fnd = new THREE.Mesh(new RoundedBoxGeometry(3.96, 0.3, 0.3, 2, 0.02), found);
  fnd.position.set(-1.05, 0.15, -2.8);
  house.add(mark(fnd));
  const fnd2 = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.3, 2.3, 2, 0.02), found);
  fnd2.position.set(-2.88, 0.15, -1.9);
  house.add(mark(fnd2));
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(3.9, 0.17, 0.05), siding, 14 + 14);
  for (let i = 0; i < 14; i++) {
    tmp.position.set(-1.05, 0.38 + i * 0.145, -2.675);
    tmp.rotation.set(0.05, 0, 0);
    tmp.scale.set(1, 1, 1);
    tmp.updateMatrix();
    boards.setMatrixAt(i, tmp.matrix);
    tmp.position.set(-2.775, 0.38 + i * 0.145, -1.9);
    tmp.rotation.set(0, Math.PI / 2, 0.05);
    tmp.scale.set(2.2 / 3.9, 1, 1);
    tmp.updateMatrix();
    boards.setMatrixAt(14 + i, tmp.matrix);
  }
  boards.castShadow = boards.receiveShadow = true;
  house.add(boards);
  const doorMat = new THREE.MeshPhysicalMaterial({ color: 0x3f5b3a, roughness: 0.4, clearcoat: 0.6 });
  const door = new THREE.Mesh(new RoundedBoxGeometry(0.78, 1.55, 0.06, 2, 0.01), doorMat);
  door.position.set(-1.0, 0.3 + 0.775, -2.66);
  house.add(mark(door));
  const dFrame = new THREE.Mesh(new RoundedBoxGeometry(0.98, 1.68, 0.05, 2, 0.01), trim);
  dFrame.position.set(-1.0, 0.3 + 0.84, -2.69);
  house.add(mark(dFrame));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc9c2a8, metalness: 1, roughness: 0.25 }));
  knob.position.set(-0.7, 1.05, -2.62);
  house.add(knob);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9cc3d5, roughness: 0.06, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.7 });
  for (const wx of [-2.15, 0.1]) {
    const fr = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.98, 0.07, 2, 0.01), trim);
    fr.position.set(wx, 1.55, -2.67);
    house.add(mark(fr));
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.82, 0.03), glass);
    gl.position.set(wx, 1.55, -2.62);
    house.add(gl);
    for (const [w, h, x, y] of [[0.02, 0.82, 0, 0], [0.62, 0.02, 0, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), trim);
      m.position.set(wx + x, 1.55 + y, -2.6);
      house.add(m);
    }
  }
  const roofMat = std(0x4a5148, 0.7);
  const roof = new THREE.Group();
  roof.position.set(-1.05, 2.72, -2.45);
  roof.rotation.x = 0.36;
  const roofSlab = mark(new THREE.Mesh(new RoundedBoxGeometry(4.3, 0.09, 1.55, 2, 0.02), roofMat));
  roof.add(roofSlab);
  const roofSnow = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.1, 1.45, 3, 0.04), snowMat);
  roofSnow.receiveShadow = true;
  roof.add(roofSnow);
  house.add(roof);
  const cap = mark(new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.07, 2.4, 2, 0.02), roofMat));
  cap.position.set(-2.9, 2.74, -1.9);
  house.add(cap);
  const capSnow = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.08, 2.3, 3, 0.03), snowMat);
  capSnow.position.set(-2.9, 2.8, -1.9);
  house.add(capSnow);
  // landing step at the door
  const step = mark(new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.08, 0.5, 2, 0.02), std(0xb7b2a5, 0.85)));
  step.position.set(-1.0, 0.04, -2.35);
  dio.add(step);

  // ---------- Snow: a displaced blanket that is cut by the pusher ----------
  const snowGeo = new THREE.PlaneGeometry(5.9, 5.45, 170, 156);
  snowGeo.rotateX(-Math.PI / 2);
  snowGeo.translate(0, 0, 0.225);
  const snowBlanket = new THREE.MeshPhysicalMaterial({ color: 0xf4f8fb, roughness: 0.88, sheen: 0.5, sheenColor: col(0x9cc3d5) });
  const SNOW_FN = /* glsl */ `
    uniform float uSnow; uniform float uPlowZ;
    float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
    float pathX(float z){ return -1.0 + 0.5 * sin((z + 2.5) * 0.75); }
    float snowH(vec2 xz){
      float base = 0.08 + 0.06 * vn(xz * 1.7) + 0.03 * vn(xz * 5.0);
      float edge = smoothstep(2.99, 2.8, max(abs(xz.x), abs(xz.y)));
      float h = base * edge * uSnow;
      float hw = 0.42;
      float dx = abs(xz.x - pathX(xz.y));
      float zc = smoothstep(uPlowZ + 0.1, uPlowZ - 0.1, xz.y);
      float inP = 1.0 - smoothstep(hw - 0.04, hw + 0.05, dx);
      float berm = smoothstep(hw - 0.02, hw + 0.1, dx) * (1.0 - smoothstep(hw + 0.12, hw + 0.4, dx));
      h *= 1.0 - zc * inP;
      h += zc * berm * 0.05 * uSnow * edge;
      h += inP * (1.0 - zc) * exp(-pow((xz.y - uPlowZ - 0.2) / 0.28, 2.0)) * 0.07 * uSnow;
      return h;
    }`;
  snowBlanket.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSnow, uPlowZ });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + SNOW_FN)
      .replace(
        '#include <beginnormal_vertex>',
        `float e = 0.03;
        vec3 objectNormal = normalize(vec3(snowH(position.xz - vec2(e, 0.)) - snowH(position.xz + vec2(e, 0.)), 2.0 * e, snowH(position.xz - vec2(0., e)) - snowH(position.xz + vec2(0., e))));
        #ifdef USE_TANGENT
        vec3 objectTangent = vec3(tangent.xyz);
        #endif`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, -0.03 + snowH(position.xz), position.z);');
  };
  const snow = new THREE.Mesh(snowGeo, snowBlanket);
  snow.receiveShadow = true;
  snow.frustumCulled = false;
  dio.add(snow);

  // ---------- Pusher: a bevelled blade on struts and a long handle ----------
  const pusher = new THREE.Group();
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.02, 0);
  bladeShape.bezierCurveTo(0.0, 0.1, -0.06, 0.22, -0.17, 0.32);
  bladeShape.lineTo(-0.2, 0.3);
  bladeShape.bezierCurveTo(-0.1, 0.2, -0.04, 0.1, -0.02, 0);
  bladeShape.closePath();
  const bladeG = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.9, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  bladeG.translate(0, 0, -0.45);
  const moldboard = mark(new THREE.Mesh(bladeG, new THREE.MeshPhysicalMaterial({ color: 0x3f5b3a, roughness: 0.35, metalness: 0.3, clearcoat: 0.8 })), true, false);
  moldboard.rotation.y = -Math.PI / 2;
  pusher.add(moldboard);
  const steel = new THREE.MeshStandardMaterial({ color: 0xaab2ad, roughness: 0.3, metalness: 1 });
  const cut = mark(new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.022, 0.05, 2, 0.008), steel), true, false);
  cut.position.set(0, 0.012, 0.01);
  pusher.add(cut);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 10), std(0xcaa97c, 0.6));
  handle.position.set(0, 0.62, -0.55);
  handle.rotation.x = -1.0;
  pusher.add(mark(handle, true, false));
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20), std(0x2b3329, 0.7));
  grip.position.set(0, 1.12, -0.97);
  grip.rotation.set(0, 0, 0);
  pusher.add(grip);
  for (const sx of [-0.28, 0.28]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.42, 6), steel);
    strut.position.set(sx, 0.2, -0.17);
    strut.rotation.x = -1.0;
    pusher.add(strut);
  }
  dio.add(pusher);

  // ---------- Snowfall ----------
  const FLAKES = 2200;
  const fp = new Float32Array(FLAKES * 3);
  const fs = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) {
    fp.set([(R() * 2 - 1) * 3.6, 0, (R() * 2 - 1) * 3.6], i * 3);
    fs[i] = R();
  }
  const flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  flakeGeo.setAttribute('seed', new THREE.BufferAttribute(fs, 1));
  const uSnowing = { value: 0 };
  const flakeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime, uSnowing, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime; uniform float uSnowing; uniform float uPx; varying float vA;
      void main() {
        float life = fract(seed * 9.7 + uTime * (0.07 + seed * 0.05));
        vec3 p = position;
        p.y = mix(5.2, -0.1, life);
        p.x += sin(uTime * 0.7 + seed * 40.0) * 0.25;
        p.z += cos(uTime * 0.6 + seed * 30.0) * 0.25;
        vA = uSnowing * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.92, 1.0, life));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (5.0 + seed * 6.0) * uPx * (10.0 / -mv.z) * 0.8;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.18, d) * vA;
        vec3 c = mix(vec3(0.6, 0.76, 0.84), vec3(1.0), smoothstep(0.5, 0.1, d));
        gl_FragColor = vec4(c, a * 0.95);
      }`,
  });
  const flakes = new THREE.Points(flakeGeo, flakeMat);
  flakes.frustumCulled = false;
  dio.add(flakes);

  // ---------- Contact shadow under the floating slab ----------
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    r.addColorStop(0, 'rgba(27,42,27,0.5)');
    r.addColorStop(1, 'rgba(27,42,27,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.3;
  root.add(shadow);

  // ---------- Lights ----------
  const key = new THREE.DirectionalLight(0xfff0d2, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 });
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.07;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9cc3d5, 0.9);
  rim.position.set(-6, 3, -6);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xe8f0f5, 0x4c3a2a, 0.45));

  // ---------- Season state ----------
  let manual: number | null = null;
  let pSet = 0;
  addEventListener('demo:season', (e) => {
    manual = (e as CustomEvent<{ value: number }>).detail.value;
    pSet = ctx.progress();
  });
  let S = 0;
  let sent = -1;
  const lawnC = [col(0x6b9644), col(0xa39a4b), col(0x8e9b7c)];
  const sunC = [col(0xfff0d2), col(0xffdcae), col(0xdfeaf5)];
  const tint = col(0x8a7b3c);
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const lawn = new THREE.Color();
  const sun = new THREE.Color();

  st.onFrame((t, dt, p) => {
    if (manual !== null && Math.abs(p - pSet) > 0.03) manual = null;
    const target = manual ?? Math.min(1, Math.max(0, (p - 0.1) / 0.72));
    S += (target - S) * (1 - Math.exp(-dt * (manual !== null ? 4 : 9)));
    if (Math.abs(S - sent) > 0.002) {
      sent = S;
      dispatchEvent(new CustomEvent('demo:season-state', { detail: S }));
    }
    const turn = span(S, 0.04, 0.28);
    const fall = span(S, 0.22, 0.5);
    const sn = span(S, 0.46, 0.72);
    const plowK = span(S, 0.72, 0.97);
    uTurn.value = turn;
    uFall.value = fall;
    uSnow.value = sn;
    uTime.value = t;
    snow.visible = sn > 0.002;
    uPlowZ.value = plowK <= 0 ? -3 : plowK >= 1 ? 3.6 : -2.4 + plowK * 5.6;
    uSnowing.value = span(S, 0.38, 0.5) * (1 - span(S, 0.74, 0.9));

    lawn.copy(lawnC[0]).lerp(lawnC[1], turn).lerp(lawnC[2], sn);
    turfMat.color.copy(lawn);
    grassMat.color.copy(lawn);
    shrubs.forEach(({ m, cap, c }) => {
      (m.material as InstanceType<typeof THREE.MeshStandardMaterial>).color.copy(c).lerp(tint, turn * 0.3);
      cap.scale.set(Math.max(0.001, sn) * 1.06 * m.scale.x, 1.06 * m.scale.y, Math.max(0.001, sn) * 1.06 * m.scale.z);
    });
    roofSnow.visible = capSnow.visible = sn > 0.01;
    roofSnow.scale.set(1, Math.max(0.001, sn), 1);
    roofSnow.position.y = 0.045 + sn * 0.05;
    capSnow.scale.y = Math.max(0.001, sn);
    const bl = 1 - span(S, 0.12, 0.34);
    for (let i = 0; i < bloomPos.length; i++) {
      const b = bloomPos[i];
      tmp.position.copy(b);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(Math.max(0.001, bl));
      tmp.updateMatrix();
      blooms.setMatrixAt(i, tmp.matrix);
      tmp.position.set(b.x, b.y / 2 + 0.05, b.z);
      tmp.scale.set(1, Math.max(0.001, (b.y - 0.05) * (0.4 + 0.6 * bl)), 1);
      tmp.updateMatrix();
      stems.setMatrixAt(i, tmp.matrix);
    }
    blooms.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = true;

    // sun lowers and cools with the season
    const el = 0.95 - S * 0.5;
    key.position.set(Math.cos(0.8) * Math.cos(el) * 12, Math.sin(el) * 12, Math.sin(0.8) * Math.cos(el) * 12);
    key.intensity = 2.7 - S * 0.9;
    sun.copy(sunC[0]).lerp(sunC[1], turn).lerp(sunC[2], sn);
    key.color.copy(sun);

    // pusher rides the cleared edge of the path
    const pz = uPlowZ.value;
    const vis = span(plowK, 0, 0.05) * (1 - span(plowK, 0.95, 1));
    pusher.visible = vis > 0.01;
    pusher.scale.setScalar(Math.max(0.001, vis));
    pusher.position.set(pathX(pz), 0.07 + (1 - vis) * 0.2, pz + 0.02);
    pusher.rotation.y = Math.atan2(0.375 * Math.cos((pz + 2.5) * 0.75), 1);

    // pointer on the lawn
    ray.setFromCamera(new THREE.Vector2(st.look.x, -st.look.y), camera);
    if (ray.ray.intersectPlane(plane, hit)) {
      dio.worldToLocal(hit);
      uPtr.value.set(hit.x, hit.z, ctx.touch ? 0 : 1);
    }

    // diorama: idle drift, scroll turn, pointer tilt (±6°)
    dio.rotation.y = -0.38 + Math.sin(t * 0.22) * 0.14 + p * 0.5 + st.look.x * 0.1;
    dio.rotation.x = st.look.y * 0.1;
    dio.rotation.z = -st.look.x * 0.03;
    dio.position.y = Math.sin(t * 0.8) * 0.05;
    shadow.scale.setScalar(1 - Math.sin(t * 0.8) * 0.02);

    // camera: orbit above-front, push in through the seasons, pull back for the finish
    const narrow = camera.aspect < 0.9;
    const end = span(p, 0.8, 1);
    const dist = (narrow ? Math.max(13, 8.2 / (0.536 * camera.aspect)) : 17.5) * (1 - 0.2 * span(p, 0.08, 0.4) * (1 - end) + 0.1 * end);
    const elev = 0.5 + 0.1 * end - 0.04 * span(p, 0.08, 0.4);
    camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
    camLook.set(0, (narrow ? 1.1 : 2.2 - 0.7 * span(p, 0.08, 0.4)) - end * 0.2, 0);
    camera.lookAt(camLook);
  });

  return st.handle;
}
