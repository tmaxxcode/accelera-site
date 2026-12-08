/*
  Walnut & Plaster: one kitchen corner in three states of the same geometry.
  A diagonal wipe moves through the room: ink drawing (edges) -> raw framing and plywood -> finished
  walnut, stone and brass. Three clipping bands (lines / raw / finished) share one sweep plane.
  Scroll (0 -> 1): the room clears, the drawing draws itself, framing climbs wall by wall, finishes wipe in,
  the pendants switch on and the camera ends at island height. p = 0 is a cutaway of all three states (the poster).
  Finish picker (window event 'demo:finish': walnut | sage | plaster) swaps fronts and counter live.
*/
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

type Finish = 'walnut' | 'sage' | 'plaster';

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.0, envIntensity: 0.75 });
  const { THREE, scene, camera, renderer } = st;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  RectAreaLightUniformsLib.init();

  // ---------- Clip bands: one sweep direction, three bands ----------
  const n = new THREE.Vector3(0.45, 1, 0.2).normalize();
  const nn = n.clone().negate();
  let sMin = Infinity;
  let sMax = -Infinity;
  for (const x of [-2.3, 2.3]) for (const y of [0, 2.7]) for (const z of [-1.6, 2.5]) {
    const s = n.x * x + n.y * y + n.z * z;
    sMin = Math.min(sMin, s);
    sMax = Math.max(sMax, s);
  }
  sMin -= 0.05;
  const sRange = sMax - sMin + 0.1;
  const S = (l: number) => sMin + l * sRange;
  const pFin = new THREE.Plane(nn, 0);
  const pRawLo = new THREE.Plane(n, 0);
  const pRawHi = new THREE.Plane(nn, 0);
  const pLnLo = new THREE.Plane(n, 0);
  const pLnHi = new THREE.Plane(nn, 0);
  const CLIP = { fin: [pFin], raw: [pRawLo, pRawHi], line: [pLnLo, pLnHi] };
  const setBands = (h2: number, h1: number, h0: number) => {
    pFin.constant = S(h2);
    pRawLo.constant = -S(h2);
    pRawHi.constant = S(h1);
    pLnLo.constant = -S(h1);
    pLnHi.constant = S(h0);
  };

  // ---------- Procedural textures ----------
  const tex = (c: HTMLCanvasElement, rep?: [number, number]) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rep) t.repeat.set(rep[0], rep[1]);
    return t;
  };
  const cv = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')!] as const;
  };
  /** Gray grain, streaks along Y (vertical = true) or X. Multiplies the material colour. */
  const grain = (vertical: boolean, lo: number, seed: number) => {
    const r = rng(seed);
    const [c, g] = cv(512, 512);
    g.fillStyle = '#e6e6e6';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const v = Math.floor(255 * (lo + (1 - lo) * r()));
      g.strokeStyle = `rgba(${v},${v},${v},${0.18 + r() * 0.5})`;
      g.lineWidth = 0.6 + r() * 3;
      const p = r() * 512;
      const wob = (r() - 0.5) * 30;
      g.beginPath();
      if (vertical) {
        g.moveTo(p, 0);
        g.bezierCurveTo(p + wob, 170, p - wob, 340, p + wob * 0.4, 512);
      } else {
        g.moveTo(0, p);
        g.bezierCurveTo(170, p + wob, 340, p - wob, 512, p + wob * 0.4);
      }
      g.stroke();
    }
    return tex(c);
  };
  const marble = (base: string, vein: string, seed: number, strong: number) => {
    const r = rng(seed);
    const [c, g] = cv(1024, 512);
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 22; i++) {
      let x = r() * 1024;
      let y = r() * 512;
      g.strokeStyle = vein;
      g.globalAlpha = (0.08 + r() * 0.22) * strong;
      g.lineWidth = 0.6 + r() * (i % 5 === 0 ? 5 : 1.8);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 14; k++) {
        x += 40 + r() * 60;
        y += (r() - 0.42) * 70;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    return tex(c);
  };
  const butcher = (seed: number) => {
    const r = rng(seed);
    const [c, g] = cv(512, 512);
    for (let i = 0; i < 16; i++) {
      const v = 150 + Math.floor(r() * 80);
      g.fillStyle = `rgb(${v},${v - 18},${v - 40})`;
      g.fillRect(0, i * 32, 512, 32);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(60,35,20,${0.1 + r() * 0.2})`;
        g.lineWidth = 0.8 + r() * 1.4;
        const y = i * 32 + 2 + r() * 28;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(170, y + (r() - 0.5) * 6, 340, y + (r() - 0.5) * 6, 512, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(40,24,14,0.5)';
      g.fillRect(0, i * 32, 512, 1.5);
    }
    return tex(c);
  };
  const tileTex = (() => {
    const r = rng(7);
    const [c, g] = cv(256, 256);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 2; i++) {
        const v = 225 + Math.floor(r() * 18);
        g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
        g.fillRect(i * 128 + 1.5, j * 64 + 1.5, 125, 61);
      }
    }
    g.fillStyle = '#bba995';
    for (let j = 0; j <= 4; j++) g.fillRect(0, j * 64 - 1, 256, 2);
    for (let i = 0; i <= 2; i++) g.fillRect(i * 128 - 1, 0, 2, 256);
    return tex(c);
  })();
  const plasterBump = (() => {
    const r = rng(3);
    const [c, g] = cv(256, 256);
    g.fillStyle = '#888';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(100 + r() * 90);
      g.fillStyle = `rgba(${v},${v},${v},0.25)`;
      g.beginPath();
      g.arc(r() * 256, r() * 256, 4 + r() * 22, 0, 6.283);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const grainV = grain(true, 0.62, 11);
  const grainH = grain(false, 0.7, 5);

  // ---------- Materials ----------
  const clip = <M extends InstanceType<typeof THREE.Material>>(m: M, band: keyof typeof CLIP): M => {
    m.clippingPlanes = CLIP[band];
    m.clipShadows = true;
    return m;
  };
  const FIN = {
    walnut: { front: new THREE.Color(0x8f5d3b), counter: 'marble' },
    sage: { front: new THREE.Color(0x889878), counter: 'soap' },
    plaster: { front: new THREE.Color(0xe9ddcd), counter: 'butcher' },
  } as const;
  const frontMat = clip(new THREE.MeshPhysicalMaterial({ color: FIN.walnut.front.clone(), map: grainV, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }), 'fin');
  const counterMats = {
    marble: clip(new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: marble('#f2eee7', '#8a857b', 21, 1), roughness: 0.2, clearcoat: 0.35, clearcoatRoughness: 0.2 }), 'fin'),
    soap: clip(new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: marble('#33342f', '#a5a79c', 33, 0.55), roughness: 0.42, clearcoat: 0.1 }), 'fin'),
    butcher: clip(new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: butcher(9), roughness: 0.45, clearcoat: 0.2, clearcoatRoughness: 0.5 }), 'fin'),
  };
  const brass = clip(new THREE.MeshStandardMaterial({ color: 0xc09a5c, roughness: 0.28, metalness: 1 }), 'fin');
  const carcassDark = clip(new THREE.MeshStandardMaterial({ color: 0x2b2019, roughness: 0.85 }), 'fin');
  const plasterMat = clip(new THREE.MeshStandardMaterial({ color: 0xf6eee4, roughness: 0.95, bumpMap: plasterBump, bumpScale: 0.6 }), 'fin');
  const trimMat = clip(new THREE.MeshStandardMaterial({ color: 0xf6efe7, roughness: 0.55 }), 'fin');
  const tileMat = clip(new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tileTex, roughness: 0.25, clearcoat: 0.5 }), 'fin');
  const steel = clip(new THREE.MeshStandardMaterial({ color: 0xb7babc, roughness: 0.32, metalness: 0.95 }), 'fin');
  const blackGlass = clip(new THREE.MeshPhysicalMaterial({ color: 0x1b1a19, roughness: 0.15, metalness: 0.4, clearcoat: 1 }), 'fin');
  const rangeBody = clip(new THREE.MeshStandardMaterial({ color: 0x2a2825, roughness: 0.35, metalness: 0.7 }), 'fin');
  const oakMat = clip(new THREE.MeshStandardMaterial({ color: 0xcaa475, map: grainH, roughness: 0.5 }), 'fin');
  const glassMat = clip(new THREE.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false }), 'fin');
  const vesselA = clip(new THREE.MeshStandardMaterial({ color: 0x8a9a7b, roughness: 0.6 }), 'fin');
  const vesselB = clip(new THREE.MeshStandardMaterial({ color: 0xe9ddcd, roughness: 0.7 }), 'fin');
  const shadeMat = clip(new THREE.MeshStandardMaterial({ color: 0xb8924f, roughness: 0.3, metalness: 1, side: THREE.DoubleSide }), 'fin');
  const bulbMat = clip(new THREE.MeshStandardMaterial({ color: 0x302418, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.5 }), 'fin');
  const ply = clip(new THREE.MeshStandardMaterial({ color: 0xd2b184, map: grainH, roughness: 0.85 }), 'raw');
  const stud = clip(new THREE.MeshStandardMaterial({ color: 0xc79d62, map: grainV, roughness: 0.9 }), 'raw');
  const lineMat = clip(new THREE.LineBasicMaterial({ color: 0x5a3e2b, transparent: true, opacity: 0.92 }), 'line');
  const gridMat = clip(new THREE.LineBasicMaterial({ color: 0x8a9a7b, transparent: true, opacity: 0.7 }), 'line');

  // ---------- Lights ----------
  scene.add(new THREE.HemisphereLight(0xfff2e0, 0xb59c85, 0.55));
  const key = new THREE.DirectionalLight(0xffe7c8, 2.3);
  key.position.set(-2.5, 5.5, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -4.2;
  sc.right = 4.2;
  sc.top = 4.2;
  sc.bottom = -4.2;
  sc.near = 1;
  sc.far = 14;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xfff0dd, 0.9);
  rim.position.set(4.5, 3, -4.5);
  scene.add(rim);
  const win = new THREE.RectAreaLight(0xffe6c4, 5, 0.9, 0.95);
  win.position.set(1.05, 1.58, -1.4);
  win.lookAt(1.05, 1.0, 2);
  scene.add(win);
  const pendantLight = new THREE.PointLight(0xffc98a, 0, 4, 2);
  pendantLight.position.set(0, 1.7, 0.85);
  scene.add(pendantLight);

  // ---------- Kitchen ----------
  const kitchen = new THREE.Group();
  scene.add(kitchen);
  const lineSeg: number[] = [];
  const v3 = new THREE.Vector3();
  const addEdges = (geo: InstanceType<typeof THREE.BufferGeometry>, m: InstanceType<typeof THREE.Matrix4>, thr = 40) => {
    const pa = new THREE.EdgesGeometry(geo, thr).attributes.position;
    for (let i = 0; i < pa.count; i++) {
      v3.fromBufferAttribute(pa, i).applyMatrix4(m);
      lineSeg.push(v3.x, v3.y, v3.z);
    }
  };
  const eul = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const ONE = new THREE.Vector3(1, 1, 1);
  interface PartOpts {
    pos: [number, number, number];
    rot?: [number, number, number];
    fin?: InstanceType<typeof THREE.Material>;
    raw?: InstanceType<typeof THREE.Material>;
    lines?: boolean;
    lineGeo?: InstanceType<typeof THREE.BufferGeometry>;
    thr?: number;
    shadow?: boolean;
  }
  const part = (geo: InstanceType<typeof THREE.BufferGeometry>, o: PartOpts) => {
    for (const mat of [o.fin, o.raw]) {
      if (!mat) continue;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...o.pos);
      if (o.rot) m.rotation.set(...o.rot);
      m.castShadow = o.shadow !== false;
      m.receiveShadow = true;
      kitchen.add(m);
    }
    if (o.lines !== false) {
      eul.set(...(o.rot ?? [0, 0, 0]));
      quat.setFromEuler(eul);
      addEdges(o.lineGeo ?? geo, new THREE.Matrix4().compose(v3.set(...o.pos), quat, ONE), o.thr);
    }
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const rbox = (w: number, h: number, d: number, r = 0.004) => new RoundedBoxGeometry(w, h, d, 2, r);
  const scaleUV = (g: InstanceType<typeof THREE.BufferGeometry>, u: number, v: number) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    return g;
  };

  // Ground pad (one plinth, always visible) + soft contact shadow
  const padMat = new THREE.MeshStandardMaterial({ color: 0xf0e6da, roughness: 0.9 });
  const pad = new THREE.Mesh(new RoundedBoxGeometry(4.9, 0.14, 4.5, 3, 0.03), padMat);
  pad.position.set(0, -0.07, 0.45);
  pad.receiveShadow = true;
  scene.add(pad);
  const shadowTex = (() => {
    const [c, g] = cv(256, 256);
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    r.addColorStop(0, 'rgba(60,35,20,0.5)');
    r.addColorStop(1, 'rgba(60,35,20,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0, -0.141, 0.45);
  scene.add(contact);

  // Floor: subfloor (raw) and oak planks (finished, instanced)
  part(box(4.5, 0.025, 4.0), { pos: [0, 0.0125, 0.45], raw: ply, shadow: false });
  part(box(4.5, 0.02, 4.0), { pos: [0, 0.01, 0.45], lines: true });
  {
    const rows = 25;
    const planks = new THREE.InstancedMesh(box(1, 1, 1), oakMat, rows * 3);
    const r = rng(2);
    const mt = new THREE.Matrix4();
    const col = new THREE.Color();
    let k = 0;
    for (let i = 0; i < rows; i++) {
      const z = -1.55 + 0.16 * i + 0.08;
      const off = (i * 0.73) % 1.5;
      for (let j = 0; j < 3; j++) {
        const x0 = Math.max(-2.25, -2.25 + off - 1.5 + j * 1.5);
        const x1 = Math.min(2.25, -2.25 + off + j * 1.5);
        const len = x1 - x0;
        if (len < 0.05) {
          mt.makeScale(0, 0, 0);
        } else {
          mt.compose(v3.set((x0 + x1) / 2, 0.01, z), quat.identity(), new THREE.Vector3(len - 0.004, 0.02, 0.155));
        }
        planks.setMatrixAt(k, mt);
        const v = 0.86 + r() * 0.2;
        planks.setColorAt(k++, col.setRGB(v, v * 0.985, v * 0.96));
      }
    }
    planks.receiveShadow = true;
    kitchen.add(planks);
  }
  // Floor grid for the drawing
  {
    const g: number[] = [];
    for (let x = -2.4; x <= 2.41; x += 0.3) g.push(x, 0.001, -1.7, x, 0.001, 2.45);
    for (let z = -1.7; z <= 2.46; z += 0.3) g.push(-2.4, 0.001, z, 2.4, 0.001, z);
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(g, 3));
    kitchen.add(new THREE.LineSegments(gg, gridMat));
  }

  // Walls: back wall with a window opening (extruded shape with a hole), side wall, baseboards
  {
    const shape = new THREE.Shape();
    shape.moveTo(-2.25, 0);
    shape.lineTo(2.25, 0);
    shape.lineTo(2.25, 2.6);
    shape.lineTo(-2.25, 2.6);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(0.6, 1.1);
    hole.lineTo(1.5, 1.1);
    hole.lineTo(1.5, 2.05);
    hole.lineTo(0.6, 2.05);
    hole.closePath();
    shape.holes.push(hole);
    const wallGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
    part(wallGeo, { pos: [0, 0, -1.55], fin: plasterMat, thr: 30 });
    part(box(0.1, 2.6, 2.95), { pos: [-2.2, 1.3, -0.075], fin: plasterMat });
    part(box(4.3, 0.1, 0.014), { pos: [0, 0.05, -1.443], fin: trimMat, lines: false });
    part(box(0.014, 0.1, 2.85), { pos: [-2.143, 0.05, -0.02], fin: trimMat, lines: false });
    // Window casing, mullions and daylight
    for (const [w, h, x, y] of [
      [0.98, 0.05, 1.05, 2.075],
      [0.98, 0.05, 1.05, 1.085],
      [0.05, 0.95, 0.585, 1.575],
      [0.05, 0.95, 1.515, 1.575],
      [0.03, 0.9, 1.05, 1.575],
      [0.9, 0.03, 1.05, 1.6],
    ]) part(box(w, h, 0.07), { pos: [x, y, -1.5], fin: trimMat, lines: false });
    part(new THREE.PlaneGeometry(0.9, 0.95), { pos: [1.05, 1.575, -1.52], fin: glassMat, lines: false, shadow: false });
    // Floating shelves + vessels on the side wall
    for (const y of [1.45, 1.85]) {
      part(rbox(0.26, 0.04, 1.1, 0.006), { pos: [-2.02, y, -0.05], fin: frontMat, raw: ply });
    }
    const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32);
    part(lathe([[0.001, 0], [0.05, 0], [0.075, 0.08], [0.05, 0.19], [0.03, 0.22], [0.034, 0.25], [0.03, 0.25]]), { pos: [-2.0, 1.47, -0.4], fin: vesselA, lines: false });
    part(lathe([[0.001, 0], [0.04, 0], [0.055, 0.05], [0.05, 0.12], [0.056, 0.125], [0.001, 0.125]]), { pos: [-2.02, 1.47, 0.1], fin: vesselB, lines: false });
    part(lathe([[0.001, 0], [0.04, 0], [0.09, 0.1], [0.07, 0.2], [0.028, 0.26], [0.03, 0.3], [0.024, 0.3]]), { pos: [-2.0, 1.87, 0.25], fin: vesselB, lines: false });
    part(lathe([[0.001, 0], [0.06, 0], [0.065, 0.06], [0.05, 0.1], [0.052, 0.12]]), { pos: [-2.0, 1.87, -0.35], fin: vesselA, lines: false });
  }

  // Raw framing (studs, plates, header around the window), instanced
  {
    const L: [number, number, number, number, number, number][] = []; // cx cy cz sx sy sz
    const sx = 0.04;
    L.push([0, 0.02, -1.5, 4.4, 0.04, 0.09], [0, 2.54, -1.5, 4.4, 0.04, 0.09], [0, 2.58, -1.5, 4.4, 0.04, 0.09]);
    for (let x = -2.1; x <= 2.2; x += 0.4) {
      if (x > 0.5 && x < 1.6) continue;
      L.push([x, 1.29, -1.5, sx, 2.5, 0.09]);
    }
    L.push([0.53, 1.29, -1.5, sx, 2.5, 0.09], [1.57, 1.29, -1.5, sx, 2.5, 0.09]);
    L.push([1.05, 2.125, -1.5, 1.1, 0.15, 0.09], [1.05, 1.08, -1.5, 1.0, 0.04, 0.09]);
    for (const x of [0.8, 1.05, 1.3]) L.push([x, 2.31, -1.5, sx, 0.46, 0.09], [x, 0.56, -1.5, sx, 1.0, 0.09]);
    L.push([-2.2, 0.02, -0.075, 0.09, 0.04, 2.95], [-2.2, 2.54, -0.075, 0.09, 0.04, 2.95], [-2.2, 2.58, -0.075, 0.09, 0.04, 2.95]);
    for (let z = -1.3; z <= 1.35; z += 0.4) L.push([-2.2, 1.29, z, 0.09, 2.5, sx]);
    const inst = new THREE.InstancedMesh(box(1, 1, 1), stud, L.length);
    const m = new THREE.Matrix4();
    const unit = box(1, 1, 1);
    L.forEach(([cx, cy, cz, a, b, c], i) => {
      m.compose(v3.set(cx, cy, cz), quat.identity(), new THREE.Vector3(a, b, c));
      inst.setMatrixAt(i, m);
      addEdges(unit, m);
    });
    inst.castShadow = inst.receiveShadow = true;
    kitchen.add(inst);
  }

  // ---------- Cabinets ----------
  const pulls: { x: number; y: number; z: number; len: number; v: boolean }[] = [];
  const doorGeos = new Map<string, InstanceType<typeof THREE.BufferGeometry>>();
  const shaker = (w: number, h: number) => {
    const key = `${w.toFixed(3)}x${h.toFixed(3)}`;
    let g = doorGeos.get(key);
    if (g) return g;
    const s = Math.min(0.062, w / 3.2, h / 3.2);
    const o = new THREE.Shape();
    o.moveTo(-w / 2, -h / 2);
    o.lineTo(w / 2, -h / 2);
    o.lineTo(w / 2, h / 2);
    o.lineTo(-w / 2, h / 2);
    o.closePath();
    const hl = new THREE.Path();
    hl.moveTo(-w / 2 + s, -h / 2 + s);
    hl.lineTo(w / 2 - s, -h / 2 + s);
    hl.lineTo(w / 2 - s, h / 2 - s);
    hl.lineTo(-w / 2 + s, h / 2 - s);
    hl.closePath();
    o.holes.push(hl);
    const frame = new THREE.ExtrudeGeometry(o, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 1 }).toNonIndexed();
    const panel = box(w - 2 * s + 0.012, h - 2 * s + 0.012, 0.008);
    panel.translate(0, 0, 0.004);
    scaleUV(panel, 0.5, 0.5);
    g = mergeGeometries([frame, panel.toNonIndexed()])!;
    doorGeos.set(key, g);
    return g;
  };
  const GAP = 0.004;
  const front = (x0: number, x1: number, y0: number, y1: number, z: number) => {
    const w = x1 - x0 - GAP;
    const h = y1 - y0 - GAP;
    part(shaker(w, h), { pos: [(x0 + x1) / 2, (y0 + y1) / 2, z + 0.002], fin: frontMat, thr: 60 });
    return { cx: (x0 + x1) / 2, w, h };
  };
  type FrontKind = 'doors' | 'drawers' | 'sink';
  const cabinet = (x0: number, x1: number, y0: number, y1: number, zb: number, zf: number, kind: FrontKind, upper = false, doorsOnly?: number) => {
    const w = x1 - x0;
    const d = zf - zb;
    part(box(w - 0.002, y1 - y0, d), { pos: [(x0 + x1) / 2, (y0 + y1) / 2, (zb + zf) / 2], fin: carcassDark, raw: ply });
    const yb = y0 + 0.012;
    const doorRun = (xa: number, xb: number, ya: number, yt: number) => {
      const cnt = doorsOnly ?? (xb - xa > 0.78 ? 2 : 1);
      const dw = (xb - xa) / cnt;
      for (let i = 0; i < cnt; i++) {
        const a = xa + i * dw;
        const f = front(a, a + dw, ya, yt, zf);
        // Pull near the meeting edge, vertical; low on uppers, high on bases.
        const hingeLeft = cnt === 1 ? false : i === 1;
        const px = cnt === 1 ? a + dw - 0.04 : hingeLeft ? a + 0.04 : a + dw - 0.04;
        pulls.push({ x: px, y: upper ? ya + 0.14 : yt - 0.14, z: zf + 0.016, len: 0.13, v: true });
        void f;
      }
    };
    if (kind === 'doors') doorRun(x0, x1, yb, y1 - 0.004);
    if (kind === 'drawers') {
      const hs = [0.22, 0.38, 0.4].map((r) => r * (y1 - yb - 0.004));
      let y = yb;
      for (const h of hs) {
        front(x0, x1, y, y + h, zf);
        pulls.push({ x: (x0 + x1) / 2, y: y + h / 2 + (h > 0.2 ? 0.04 : 0), z: zf + 0.016, len: Math.min(0.2, w * 0.4), v: false });
        y += h;
      }
    }
    if (kind === 'sink') {
      const hh = 0.14;
      front(x0, x1, y1 - hh, y1 - 0.004, zf);
      doorRun(x0, x1, yb, y1 - hh);
    }
  };

  const zBack = -1.45;
  const zF = -0.85;
  const baseT = 0.87;
  // Base run, left to right: A, B, [range], C, D (sink), E
  cabinet(-2.15, -1.25, 0.1, baseT, zBack, zF, 'doors');
  cabinet(-1.25, -0.65, 0.1, baseT, zBack, zF, 'drawers');
  cabinet(-0.05, 0.55, 0.1, baseT, zBack, zF, 'drawers');
  cabinet(0.55, 1.55, 0.1, baseT, zBack, zF, 'sink');
  cabinet(1.55, 2.15, 0.1, baseT, zBack, zF, 'doors');
  part(box(4.3, 0.1, 0.55), { pos: [0, 0.05, zBack + 0.275], fin: carcassDark, raw: ply, lines: false });
  // Uppers
  cabinet(-2.15, -1.25, 1.5, 2.2, zBack, -1.12, 'doors', true);
  cabinet(-1.25, -0.65, 1.5, 2.2, zBack, -1.12, 'doors', true);
  cabinet(1.55, 2.15, 1.5, 2.2, zBack, -1.12, 'doors', true);
  // Counters (run), backsplash
  const cTop = 0.91;
  const counterMeshes: InstanceType<typeof THREE.Mesh>[] = [];
  const counter = (x0: number, x1: number, z0: number, z1: number, y: number, t: number) => {
    part(scaleUV(rbox(x1 - x0, t, z1 - z0), (x1 - x0) / 2.2, 1), { pos: [(x0 + x1) / 2, y + t / 2, (z0 + z1) / 2], raw: ply, thr: 30 });
    const m = new THREE.Mesh(scaleUV(rbox(x1 - x0, t, z1 - z0), (x1 - x0) / 2.2, 1), counterMats.marble);
    m.position.set((x0 + x1) / 2, y + t / 2, (z0 + z1) / 2);
    m.castShadow = m.receiveShadow = true;
    kitchen.add(m);
    counterMeshes.push(m);
  };
  counter(-2.15, -0.65, -1.45, -0.81, baseT, 0.04);
  counter(-0.05, 2.15, -1.45, -0.81, baseT, 0.04);
  for (const [a, b, y0, y1] of [
    [-2.15, 0.55, cTop, 1.5],
    [1.55, 2.15, cTop, 1.5],
    [0.55, 1.55, cTop, 1.1],
  ]) {
    part(scaleUV(box(b - a, y1 - y0, 0.012), (b - a) / 0.3, (y1 - y0) / 0.3), { pos: [(a + b) / 2, (y0 + y1) / 2, -1.444], fin: tileMat, thr: 60 });
  }

  // Range, cooktop, hood
  {
    part(rbox(0.6, 0.86, 0.64, 0.01), { pos: [-0.35, 0.47, -1.13], fin: rangeBody });
    part(box(0.5, 0.42, 0.01), { pos: [-0.35, 0.45, -0.808], fin: blackGlass, lines: false });
    part(rbox(0.6, 0.014, 0.64, 0.005), { pos: [-0.35, 0.905, -1.13], fin: blackGlass });
    const ring = new THREE.TorusGeometry(0.07, 0.007, 8, 28);
    for (const [x, z] of [[-0.5, -1.0], [-0.2, -1.0], [-0.5, -1.27], [-0.2, -1.27]]) {
      part(ring, { pos: [x, 0.92, z], rot: [Math.PI / 2, 0, 0], fin: brass, lines: false });
      part(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16), { pos: [x, 0.918, z], fin: rangeBody, lines: false });
    }
    const handle = new THREE.CylinderGeometry(0.008, 0.008, 0.5, 12);
    part(handle, { pos: [-0.35, 0.72, -0.76], rot: [0, 0, Math.PI / 2], fin: brass, lines: false });
    for (const x of [-0.58, -0.12]) part(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), { pos: [x, 0.72, -0.785], rot: [Math.PI / 2, 0, 0], fin: brass, lines: false });
    const knob = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16);
    for (let i = 0; i < 5; i++) part(knob, { pos: [-0.55 + i * 0.1, 0.83, -0.82], rot: [Math.PI / 2, 0, 0], fin: brass, lines: false });
    // Hood: sloped canopy + chimney + brass lip
    const prof = new THREE.Shape();
    prof.moveTo(0, 0);
    prof.lineTo(0.52, 0);
    prof.lineTo(0.52, 0.025);
    prof.lineTo(0.26, 0.38);
    prof.lineTo(0, 0.38);
    prof.closePath();
    const canopy = new THREE.ExtrudeGeometry(prof, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1 });
    canopy.rotateY(-Math.PI / 2);
    canopy.translate(0.45 - 0.35, 0, 0);
    part(canopy, { pos: [-0.35 - 0.1, 1.52, zBack], fin: frontMat, raw: ply, thr: 50 });
    part(box(0.42, 0.7, 0.26), { pos: [-0.35, 1.9 + 0.12, zBack + 0.13], fin: frontMat, raw: ply });
    part(box(0.91, 0.02, 0.012), { pos: [-0.35, 1.53, zBack + 0.525], fin: brass, lines: false });
  }

  // Sink and faucet
  {
    part(rbox(0.78, 0.012, 0.44, 0.004), { pos: [1.05, 0.916, -1.12], fin: steel });
    part(box(0.7, 0.004, 0.36), { pos: [1.05, 0.923, -1.12], fin: blackGlass, lines: false });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(0, 0.3, 0.03),
      new THREE.Vector3(0, 0.33, 0.1),
      new THREE.Vector3(0, 0.3, 0.17),
      new THREE.Vector3(0, 0.24, 0.19),
    ]);
    part(new THREE.TubeGeometry(curve, 32, 0.009, 10), { pos: [1.05, 0.93, -1.37], fin: brass, lines: false });
    part(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 16), { pos: [1.05, 0.925, -1.37], fin: brass, lines: false });
    part(box(0.012, 0.012, 0.09), { pos: [1.12, 0.97, -1.37], rot: [0, 0.25, 0], fin: brass, lines: false });
  }

  // Island: carcass, fronts on the camera side, waterfall end, counter
  {
    const iz0 = 0.5;
    const iz1 = 1.2;
    part(box(2.1 - 0.002, 0.8, iz1 - iz0), { pos: [0, 0.5, (iz0 + iz1) / 2], fin: carcassDark, raw: ply });
    part(box(2.1, 0.1, 0.62), { pos: [0, 0.05, 0.85], fin: carcassDark, raw: ply, lines: false });
    const mods: [number, number, FrontKind, number?][] = [
      [-1.05, -0.35, 'doors', 2],
      [-0.35, 0.35, 'drawers'],
      [0.35, 1.05, 'doors', 2],
    ];
    for (const [a, b, k, dn] of mods) {
      const w = b - a;
      if (k === 'drawers') {
        const hs = [0.22, 0.38, 0.4].map((r) => r * (0.9 - 0.112 - 0.004));
        let y = 0.112;
        for (const h of hs) {
          front(a, b, y, y + h, iz1);
          pulls.push({ x: (a + b) / 2, y: y + h / 2 + (h > 0.2 ? 0.04 : 0), z: iz1 + 0.016, len: 0.22, v: false });
          y += h;
        }
      } else {
        const cnt = dn ?? 1;
        const dw = w / cnt;
        for (let i = 0; i < cnt; i++) {
          front(a + i * dw, a + (i + 1) * dw, 0.112, 0.896, iz1);
          pulls.push({ x: i === 0 ? a + dw - 0.04 : a + i * dw + 0.04, y: 0.75, z: iz1 + 0.016, len: 0.13, v: true });
        }
      }
    }
    // End panel on the left, stone waterfall on the right
    part(box(0.02, 0.8, iz1 - iz0), { pos: [-1.06, 0.5, (iz0 + iz1) / 2], fin: frontMat, raw: ply });
    counter(-1.1, 1.1, iz0 - 0.04, iz1 + 0.07, 0.9, 0.05);
    const wf = new THREE.Mesh(scaleUV(rbox(0.04, 0.95, iz1 + 0.07 - iz0 + 0.04, 0.003), 0.4, 1), counterMats.marble);
    wf.position.set(1.12, 0.475, (iz0 - 0.04 + iz1 + 0.07) / 2);
    wf.castShadow = wf.receiveShadow = true;
    kitchen.add(wf);
    counterMeshes.push(wf);
    part(rbox(0.04, 0.95, iz1 + 0.07 - iz0 + 0.04, 0.003), { pos: [wf.position.x, wf.position.y, wf.position.z], raw: ply, thr: 30 });

    // Pendants
    part(box(1.8, 0.02, 0.02), { pos: [0, 2.64, 0.85], fin: shadeMat, lines: true });
    const shade = new THREE.LatheGeometry(
      [[0.012, 0.2], [0.05, 0.19], [0.1, 0.13], [0.15, 0.0], [0.152, -0.004], [0.145, -0.004]].map(([x, y]) => new THREE.Vector2(x, y)),
      40,
    );
    for (const x of [-0.65, 0, 0.65]) {
      part(new THREE.CylinderGeometry(0.004, 0.004, 0.65, 6), { pos: [x, 2.3, 0.85], fin: brass, lines: false, shadow: false });
      part(shade, { pos: [x, 1.8, 0.85], fin: shadeMat, thr: 70 });
      part(new THREE.SphereGeometry(0.04, 16, 12), { pos: [x, 1.82, 0.85], fin: bulbMat, lines: false, shadow: false });
    }
  }

  // Brass pulls, instanced (bars + posts)
  {
    const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 10), brass, pulls.length);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.026, 8), brass, pulls.length * 2);
    const m = new THREE.Matrix4();
    const qv = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
    const qh = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    const qp = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    pulls.forEach((p, i) => {
      m.compose(v3.set(p.x, p.y, p.z + 0.013), p.v ? qv : qh, new THREE.Vector3(1, p.len, 1));
      bars.setMatrixAt(i, m);
      const o = p.len / 2 - 0.02;
      for (const s of [-1, 1]) {
        m.compose(v3.set(p.x + (p.v ? 0 : s * o), p.y + (p.v ? s * o : 0), p.z), qp, ONE);
        posts.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m);
      }
    });
    bars.castShadow = true;
    kitchen.add(bars, posts);
  }

  // Drawing lines: one merged LineSegments for every edge in the room
  {
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lineSeg, 3));
    const ls = new THREE.LineSegments(lg, lineMat);
    ls.frustumCulled = false;
    kitchen.add(ls);
  }

  // ---------- Finish picker ----------
  let finish: Finish = (document.documentElement.dataset.finish as Finish) || 'walnut';
  const counterKey = (f: Finish) => FIN[f].counter as keyof typeof counterMats;
  const applyCounter = () => counterMeshes.forEach((m) => (m.material = counterMats[counterKey(finish)]));
  applyCounter();
  addEventListener('demo:finish', ((e: CustomEvent<Finish>) => {
    finish = e.detail;
    applyCounter();
  }) as EventListener);

  // ---------- Camera path ----------
  const K = [
    { pos: new THREE.Vector3(4.4, 2.8, 5.7), at: new THREE.Vector3(0, 1.0, 0) },
    { pos: new THREE.Vector3(3.3, 2.5, 4.7), at: new THREE.Vector3(-0.1, 1.05, -0.2) },
    { pos: new THREE.Vector3(1.5, 1.6, 3.1), at: new THREE.Vector3(-0.15, 1.2, -0.55) },
  ];
  const pos = new THREE.Vector3();
  const at = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const lerp3 = (out: InstanceType<typeof THREE.Vector3>, a: InstanceType<typeof THREE.Vector3>, b: InstanceType<typeof THREE.Vector3>, t: number) => out.copy(a).lerp(b, t);

  st.onFrame((t, dt, p) => {
    // Wipe bands. Teaser (p = 0): finished below, framing mid, drawing on top.
    const clear = span(p, 0, 0.08);
    const draw = span(p, 0.08, 0.3);
    const frame = span(p, 0.34, 0.58);
    const fin = span(p, 0.56, 0.8);
    const teaser = 1 - clear;
    const h2 = 0.72 * teaser + 1.12 * fin;
    const h1 = Math.max(h2, 0.86 * teaser + 1.12 * frame);
    setBands(h2, h1, Math.max(h1, 1.12 * Math.max(teaser, draw)));

    // Camera: dolly from a wide corner view to island eye-level, with pointer parallax
    lerp3(pos, K[0].pos, K[1].pos, span(p, 0, 0.5));
    lerp3(pos, pos, K[2].pos, span(p, 0.5, 1));
    lerp3(at, K[0].at, K[1].at, span(p, 0, 0.5));
    lerp3(at, at, K[2].at, span(p, 0.5, 1));
    const fit = Math.min(1.9, Math.max(1, 1.5 / camera.aspect));
    tmpA.copy(pos).sub(at).multiplyScalar(fit);
    tmpA.applyAxisAngle(tmpB.set(0, 1, 0), st.look.x * -0.09 + Math.sin(t * 0.25) * 0.012);
    tmpA.y += st.look.y * -0.12;
    camera.position.copy(at).add(tmpA);
    camera.lookAt(at);

    // Pendants on once the finishes land
    const lit = span(p, 0.74, 0.9);
    bulbMat.emissiveIntensity = 0.35 + lit * 3.2;
    pendantLight.intensity = 0.8 + lit * 3.5;

    // Finish colour eases toward the chosen finish
    frontMat.color.lerp(FIN[finish].front, 1 - Math.exp(-dt * 7));
  });

  return st.handle;
}
