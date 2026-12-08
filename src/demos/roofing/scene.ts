/*
  Stonegable Roofing: a gabled roof section modeled from primitives and lit like a product render.
  Scroll (0 → 1 across the pinned hero): assembled roof → the layers lift apart in order (ridge cap and
  shingles, underlayment, ice and water shield, deck) while tags with tick lines name them → the camera pushes
  through the gap between the layers → everything settles back, bottom layer first.
  Hail on/off (window event 'demo:hail'): instanced hail falls onto the shingles, bounces and leaves dents that
  stay in the shingle layer, while a sky-coloured outline shows the deck below staying clear.
*/
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const SKY = 0xa9c6d9;
const BG = 0x252b31;

// Roof geometry: two slopes meeting at the ridge, viewed from the open gable end (+x).
const PITCH = 0.49;
const COS = Math.cos(PITCH);
const SIN = Math.sin(PITCH);
const TAN = Math.tan(PITCH);
const HALF = 2.2; // horizontal half span (z)
const L = HALF / COS; // slope length
const HW = 2.4; // half width along the ridge (x)
const RY = 2.0; // ridge height
const EAVE_Y = RY - HALF * TAN;
const SH_Y = 0.1; // shingle centre, local normal offset
const SH_TOP = 0.127;

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function tex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, color = true, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new T.CanvasTexture(c);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.05, envIntensity: 0.55 });
  const { scene, camera, renderer } = st;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene.fog = new T.Fog(BG, 16, 34);
  camera.near = 0.05;
  camera.updateProjectionMatrix();

  // ---------- Textures ----------
  const pineMap = tex(256, (g, s) => {
    g.fillStyle = '#9b7a52';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(${90 + rnd() * 40},${60 + rnd() * 30},${30 + rnd() * 20},${0.1 + rnd() * 0.2})`;
      g.lineWidth = 0.6 + rnd() * 1.6;
      const x = rnd() * s;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (rnd() - 0.5) * 14, s * 0.3, x + (rnd() - 0.5) * 14, s * 0.7, x + (rnd() - 0.5) * 10, s);
      g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      g.fillStyle = 'rgba(80,50,25,0.45)';
      g.beginPath();
      g.ellipse(rnd() * s, rnd() * s, 5 + rnd() * 5, 9 + rnd() * 6, 0, 0, 7);
      g.fill();
    }
  });
  const osbMap = tex(1024, (g, s) => {
    g.fillStyle = '#9d7d56';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const l = 0.5 + rnd() * 0.5;
      g.fillStyle = `rgba(${125 + rnd() * 50},${95 + rnd() * 40},${60 + rnd() * 30},${0.35 + rnd() * 0.4})`;
      g.save();
      g.translate(rnd() * s, rnd() * s);
      g.rotate((rnd() - 0.5) * 1.2);
      g.fillRect(0, 0, 26 + rnd() * 44 * l, 5 + rnd() * 6);
      g.restore();
    }
    g.strokeStyle = 'rgba(40,26,12,0.6)';
    g.lineWidth = 3;
    for (const f of [1 / 3, 2 / 3]) {
      g.beginPath();
      g.moveTo(s * f, 0);
      g.lineTo(s * f, s);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, s / 2);
    g.lineTo(s, s / 2);
    g.stroke();
  });
  const fabric = tex(
    512,
    (g, s) => {
      g.fillStyle = '#586068';
      g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 3) {
        g.fillStyle = `rgba(255,255,255,${rnd() * 0.07})`;
        g.fillRect(0, y, s, 1);
      }
      for (let x = 0; x < s; x += 3) {
        g.fillStyle = `rgba(0,0,0,${rnd() * 0.07})`;
        g.fillRect(x, 0, 1, s);
      }
      g.fillStyle = 'rgba(30,36,40,0.5)';
      for (const y of [s * 0.25, s * 0.5, s * 0.75]) g.fillRect(0, y, s, 3);
    },
    true,
  );
  const grit = tex(
    256,
    (g, s) => {
      g.fillStyle = '#c8c8c8';
      g.fillRect(0, 0, s, s);
      const im = g.getImageData(0, 0, s, s);
      for (let i = 0; i < im.data.length; i += 4) {
        const v = 170 + rnd() * 70;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
      }
      g.putImageData(im, 0, 0);
      g.fillStyle = 'rgba(15,18,22,0.85)';
      for (const f of [1 / 3, 2 / 3]) g.fillRect(s * f - 2, s * 0.42, 4, s * 0.58);
      g.fillStyle = 'rgba(10,12,15,0.35)';
      g.fillRect(0, s * 0.985, s, s * 0.015);
    },
    true,
  );

  // ---------- Materials ----------
  const pine = new T.MeshStandardMaterial({ map: pineMap, color: 0xb9a68c, roughness: 0.8 });
  const osb = new T.MeshStandardMaterial({ map: osbMap, color: 0xbdb09c, roughness: 0.92 });
  const shield = new T.MeshPhysicalMaterial({ color: 0x1b2024, roughness: 0.8, sheen: 0.5, sheenColor: new T.Color(0x3a444c), sheenRoughness: 0.6 });
  const shieldEdge = new T.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.7 });
  const under = new T.MeshStandardMaterial({ map: fabric, bumpMap: fabric, bumpScale: 1.2, roughness: 0.92 });
  const shingleMat = new T.MeshStandardMaterial({ color: 0xffffff, map: grit, bumpMap: grit, bumpScale: 2.2, roughness: 0.92 });
  const copper = new T.MeshPhysicalMaterial({ color: 0xd9905f, roughness: 0.3, metalness: 1, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const plinth = new T.MeshPhysicalMaterial({ color: 0x1f252a, roughness: 0.85, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.6 });
  const ringMat = new T.MeshBasicMaterial({ color: SKY, transparent: true, opacity: 0, depthWrite: false, fog: false });

  const roof = new T.Group();
  scene.add(roof);

  // ---------- Plinth + contact shadow ----------
  const disc = new T.Mesh(new T.CylinderGeometry(4.5, 4.7, 0.16, 120), plinth);
  disc.position.y = -0.08;
  disc.receiveShadow = true;
  roof.add(disc);
  const rim = new T.Mesh(new T.TorusGeometry(4.5, 0.018, 8, 160), copper);
  rim.rotation.x = Math.PI / 2;
  roof.add(rim);
  const shadowTex = tex(
    256,
    (g, s) => {
      const r = g.createRadialGradient(s / 2, s / 2, 20, s / 2, s / 2, s / 2);
      r.addColorStop(0, 'rgba(0,0,0,0.6)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    },
    false,
  );
  const blob = new T.Mesh(new T.PlaneGeometry(8, 7), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.004;
  roof.add(blob);

  // ---------- Frame (stays put): studs, plates, rafters, ties ----------
  const frame = new T.Group();
  roof.add(frame);
  const xs = Array.from({ length: 7 }, (_, i) => -2.28 + i * 0.76);
  const box = (w: number, h: number, d: number, m: T.Material, r = 0.012) => new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m);
  for (const sz of [1, -1]) {
    const plate = box(HW * 2, 0.15, 0.15, pine);
    plate.position.set(0, 0.43, sz * (HALF - 0.2));
    plate.castShadow = plate.receiveShadow = true;
    frame.add(plate);
    for (const x of xs) {
      const stud = box(0.09, 0.36, 0.09, pine, 0.008);
      stud.position.set(x, 0.18, sz * (HALF - 0.2));
      stud.castShadow = true;
      frame.add(stud);
    }
  }
  for (const [i, x] of xs.entries()) {
    const tie = box(0.09, 0.15, (HALF - 0.2) * 2, pine);
    tie.position.set(x, 0.58, 0);
    tie.castShadow = tie.receiveShadow = true;
    frame.add(tie);
    if (i % 2 === 0) {
      const collar = box(0.08, 0.12, 1.7, pine);
      collar.position.set(x, 1.28, 0);
      collar.castShadow = true;
      frame.add(collar);
      const post = box(0.08, 0.8, 0.08, pine, 0.008);
      post.position.set(x, 0.99, 0);
      frame.add(post);
    }
  }

  // ---------- Layers: each one a group that lifts in world Y ----------
  const slopes = (layer: T.Group) =>
    [0, 1].map((i) => {
      const o = new T.Group();
      o.position.y = RY;
      o.rotation.y = i ? Math.PI : 0;
      const g = new T.Group();
      g.rotation.x = PITCH;
      o.add(g);
      layer.add(o);
      return g;
    });
  const mk = () => {
    const g = new T.Group();
    roof.add(g);
    return g;
  };
  const lDeck = mk();
  const lShield = mk();
  const lUnder = mk();
  const lShingle = mk();
  const lRidge = mk();

  // Rafters sit on the frame (not lifted)
  for (const g of slopes(frame)) {
    for (const x of xs) {
      const r = box(0.09, 0.26, L + 0.12, pine);
      r.position.set(x, -0.13, L / 2 + 0.04);
      r.castShadow = r.receiveShadow = true;
      g.add(r);
    }
  }

  // Deck: OSB with a copper drip edge on the eave and copper rake edges
  for (const g of slopes(lDeck)) {
    const d = box(HW * 2, 0.05, L + 0.04, osb, 0.006);
    d.position.set(0, 0.025, L / 2);
    d.castShadow = d.receiveShadow = true;
    g.add(d);
    const drip = box(HW * 2 + 0.1, 0.022, 0.11, copper, 0.008);
    drip.position.set(0, 0.052, L + 0.03);
    drip.rotation.x = 0.35;
    g.add(drip);
    for (const sx of [1, -1]) {
      const rake = box(0.035, 0.03, L, copper, 0.01);
      rake.position.set(sx * (HW + 0.02), 0.045, L / 2);
      g.add(rake);
    }
    // sky outline: damage stops above this layer
    const ring = new T.Group();
    ring.position.y = 0.09;
    for (const [w, d2, x, z] of [
      [HW * 2 + 0.12, 0.03, 0, -0.02],
      [HW * 2 + 0.12, 0.03, 0, L + 0.04],
      [0.03, L + 0.1, HW + 0.06, L / 2],
      [0.03, L + 0.1, -HW - 0.06, L / 2],
    ] as number[][]) {
      const b = new T.Mesh(new T.BoxGeometry(w, 0.02, d2), ringMat);
      b.position.set(x, 0, z);
      ring.add(b);
    }
    g.add(ring);
  }

  // Ice and water shield: dark membrane with a lap edge
  for (const g of slopes(lShield)) {
    const m = new T.Mesh(new T.BoxGeometry(HW * 2 + 0.04, 0.012, L), shield);
    m.position.set(0, 0.056, L / 2);
    m.receiveShadow = m.castShadow = true;
    g.add(m);
    const lap = new T.Mesh(new T.BoxGeometry(HW * 2 + 0.04, 0.006, 0.16), shieldEdge);
    lap.position.set(0, 0.064, L * 0.62);
    g.add(lap);
    const lap2 = lap.clone();
    lap2.position.z = L * 0.2;
    g.add(lap2);
  }

  // Underlayment: grey fabric with copper cap nails
  const NAILS = 36;
  const nailGeo = new T.CylinderGeometry(0.028, 0.028, 0.008, 10);
  for (const g of slopes(lUnder)) {
    const m = new T.Mesh(new T.BoxGeometry(HW * 2 + 0.02, 0.01, L - 0.02), under);
    m.position.set(0, 0.075, L / 2);
    m.receiveShadow = m.castShadow = true;
    g.add(m);
    const nails = new T.InstancedMesh(nailGeo, copper, NAILS);
    const o = new T.Object3D();
    for (let i = 0; i < NAILS; i++) {
      o.position.set(-HW + 0.2 + (i % 12) * 0.4, 0.083, 0.5 + Math.floor(i / 12) * 0.8);
      o.updateMatrix();
      nails.setMatrixAt(i, o.matrix);
    }
    g.add(nails);
  }

  // Shingles: instanced rows, staggered, each slightly different
  const shGeo = new RoundedBoxGeometry(0.29, 0.035, 0.21, 2, 0.012);
  const ROWS = 20;
  const dentGroups: T.Group[] = slopes(lShingle);
  const dummy = new T.Object3D();
  const col = new T.Color();
  for (const g of dentGroups) {
    const total = ROWS * 17;
    const mesh = new T.InstancedMesh(shGeo, shingleMat, total);
    let n = 0;
    for (let r = 0; r < ROWS; r++) {
      const odd = r % 2;
      const cols = odd ? 17 : 16;
      for (let c = 0; c < cols; c++) {
        let x = (odd ? -2.4 : -2.25) + c * 0.3;
        let sx = 1;
        if (odd && (c === 0 || c === 16)) {
          sx = 0.5;
          x += c === 0 ? 0.075 : -0.075;
        }
        dummy.position.set(x + (rnd() - 0.5) * 0.008, SH_Y + (rnd() - 0.5) * 0.006, L - 0.1 - r * 0.122 + (rnd() - 0.5) * 0.006);
        dummy.rotation.set(-0.075 - rnd() * 0.03, (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.025);
        dummy.scale.set(sx, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        const tone = 0.62 + rnd() * 0.5;
        col.setHSL(0.58 + (rnd() - 0.5) * 0.06, 0.1 + rnd() * 0.06, 0.2 * tone + (r % 5 === 0 ? 0.015 : 0));
        mesh.setColorAt(n, col);
        n++;
      }
    }
    mesh.count = n;
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }

  // Dents (hail damage that stays in the shingle layer)
  const DENTS = 60;
  const dentMat = new T.MeshStandardMaterial({ color: 0x3b4a56, roughness: 0.55, metalness: 0.1 });
  const dentMesh = dentGroups.map((g) => {
    const m = new T.InstancedMesh(new T.SphereGeometry(1, 14, 8), dentMat, DENTS);
    m.frustumCulled = false;
    g.add(m);
    return m;
  });
  const dents = dentMesh.map(() => Array.from({ length: DENTS }, () => ({ x: 0, z: 0, born: -9, on: false })));
  const dentNext = [0, 0];

  // Ridge cap: copper plates along both slopes plus a crown
  const CAPS = 10;
  const plateGeo = new RoundedBoxGeometry(0.5, 0.03, 0.46, 2, 0.012);
  for (const g of slopes(lRidge)) {
    const plates = new T.InstancedMesh(plateGeo, copper, CAPS);
    plates.castShadow = true;
    const o = new T.Object3D();
    for (let i = 0; i < CAPS; i++) {
      o.position.set(-HW + 0.24 + i * ((HW * 2 - 0.48) / (CAPS - 1)), 0.152, 0.17);
      o.rotation.set(-0.04, 0, 0);
      o.updateMatrix();
      plates.setMatrixAt(i, o.matrix);
    }
    g.add(plates);
  }
  const crown = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, HW * 2 + 0.06, 24), copper);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0, RY + 0.168, 0);
  crown.castShadow = true;
  lRidge.add(crown);
  for (const sx of [1, -1]) {
    const cap = new T.Mesh(new T.SphereGeometry(0.075, 16, 12), copper);
    cap.position.set(sx * (HW + 0.03), RY + 0.168, 0);
    lRidge.add(cap);
  }

  // ---------- Layer table ----------
  type Layer = { g: T.Group; lift: number; a: number; b: number; sa: number; sb: number; tag: number; ay: number; ax: number; az: number };
  const layers: Layer[] = [
    { g: lRidge, lift: 3.15, a: 0.08, b: 0.3, sa: 0.95, sb: 1, tag: 0, ay: RY + 0.2, ax: HW, az: 0 },
    { g: lShingle, lift: 2.35, a: 0.1, b: 0.32, sa: 0.93, sb: 0.99, tag: 1, ay: EAVE_Y + 0.14, ax: HW, az: HALF },
    { g: lUnder, lift: 1.65, a: 0.15, b: 0.35, sa: 0.9, sb: 0.96, tag: 2, ay: EAVE_Y + 0.09, ax: HW, az: HALF },
    { g: lShield, lift: 1.05, a: 0.2, b: 0.38, sa: 0.86, sb: 0.93, tag: 3, ay: EAVE_Y + 0.07, ax: HW, az: HALF },
    { g: lDeck, lift: 0.5, a: 0.26, b: 0.44, sa: 0.82, sb: 0.9, tag: 4, ay: EAVE_Y + 0.04, ax: HW, az: HALF },
  ];

  // ---------- Hail ----------
  const HAIL = 150;
  const hailMesh = new T.InstancedMesh(
    new T.SphereGeometry(1, 16, 12),
    new T.MeshPhysicalMaterial({ color: 0xe8f2f8, roughness: 0.12, clearcoat: 1, emissive: SKY, emissiveIntensity: 0.25 }),
    HAIL,
  );
  hailMesh.frustumCulled = false;
  hailMesh.castShadow = true;
  scene.add(hailMesh);
  const h = Array.from({ length: HAIL }, () => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: 0.05, bounces: 9, on: false }));
  let hailOn = false;
  let hailK = 0;
  let spawnAcc = 0;
  addEventListener('demo:hail', (e) => (hailOn = (e as CustomEvent<boolean>).detail));

  // Glints where hail lands (additive points, fade fast)
  const GL = 48;
  const glPos = new Float32Array(GL * 3);
  const glBorn = new Float32Array(GL).fill(-9);
  const glGeo = new T.BufferGeometry();
  glGeo.setAttribute('position', new T.BufferAttribute(glPos, 3));
  glGeo.setAttribute('born', new T.BufferAttribute(glBorn, 1));
  const glMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float born; uniform float uTime; uniform float uPx; varying float vA;
      void main() {
        float age = uTime - born;
        vA = clamp(1.0 - age / 0.45, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = vA * 70.0 * uPx / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float star = max(0.0, 1.0 - abs(c.x) * 14.0) * max(0.0, 1.0 - d * 2.0) + max(0.0, 1.0 - abs(c.y) * 14.0) * max(0.0, 1.0 - d * 2.0);
        float a = (smoothstep(0.5, 0.0, d) * 0.7 + star) * vA;
        gl_FragColor = vec4(vec3(0.66, 0.78, 0.85) * a, a);
      }`,
  });
  const glints = new T.Points(glGeo, glMat);
  glints.frustumCulled = false;
  scene.add(glints);
  let glNext = 0;

  // ---------- Lights ----------
  const key = new T.DirectionalLight(0xffc9a0, 2.6);
  key.position.set(6, 6.5, 3.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -4, near: 1, far: 22 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key);
  const rimLight = new T.DirectionalLight(SKY, 2.2);
  rimLight.position.set(-5, 3.5, -5);
  scene.add(rimLight);
  const hemi = new T.HemisphereLight(0xa4bbcd, BG, 0.55);
  scene.add(hemi);

  // ---------- Tags (HTML labels with tick lines, positioned by projecting each layer's corner) ----------
  const hero = host.closest<HTMLElement>('[data-hero]');
  const tags = [...(hero?.querySelectorAll<HTMLElement>('[data-tag]') ?? [])];
  if (hero) hero.dataset.live = 'true';
  const v = new T.Vector3();

  // ---------- Frame ----------
  const camPos = new T.Vector3();
  const camLook = new T.Vector3();
  const diveCam = new T.Vector3(7.4, 3.42, 0.15);
  let vw = 0;
  let vh = 0;
  const tmp = new T.Object3D();
  const surfaceY = (z: number) => RY + SH_TOP / COS - Math.abs(z) * TAN + layers[1].g.position.y;

  st.onFrame((t, dt, p) => {
    const W = host.clientWidth || 1;
    const H = host.clientHeight || 1;
    const aspect = W / H;
    vw = W;
    vh = H;

    // Layer lifts
    for (const l of layers) l.g.position.y = l.lift * span(p, l.a, l.b) * (1 - span(p, l.sa, l.sb));
    lRidge.position.y += span(p, 0.46, 0.54) * (1 - span(p, 0.8, 0.88)) * 9; // out of frame during the push-through
    const spread = span(p, 0.1, 0.4) * (1 - span(p, 0.84, 0.97));

    // Pointer tilt (±6°) plus a slow float
    roof.rotation.y = Math.sin(t * 0.25) * 0.05 + st.look.x * 0.105;
    roof.rotation.x = st.look.y * 0.06;
    roof.position.y = Math.sin(t * 0.7) * 0.03;

    // Camera: 3/4 hero view → pull back to hold the stack → push through the gap → back out
    const dive = span(p, 0.5, 0.64) * (1 - span(p, 0.74, 0.86));
    const k = Math.min(3.4, Math.max(1.45, 2.1 / aspect));
    const mid = spread * (1 - dive);
    camPos.set((5.4 + mid * 1.6) * k, (4.2 + mid * 0.9) * k, (6.6 + mid * 1.9) * k).lerp(diveCam, dive);
    camLook.set(dive * -3.2, (1.5 + spread * 1.5) * (1 - dive) + 3.4 * dive, 0);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 7));
    const fov = 30 + dive * 22;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 7));
      camera.updateProjectionMatrix();
    }
    camera.lookAt(camLook);

    // Tags (the stage may be inset inside the pin, so add its offset)
    const hr = host.getBoundingClientRect();
    const pr = hero!.querySelector('.hero__pin')!.getBoundingClientRect();
    const ox = hr.left - pr.left;
    const oy = hr.top - pr.top;
    roof.updateMatrixWorld();
    for (const l of layers) {
      const el = tags[l.tag];
      if (!el) continue;
      v.set(l.ax + 0.12, l.ay + l.g.position.y, l.az);
      roof.localToWorld(v);
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * W + ox;
      const y = (-v.y * 0.5 + 0.5) * H + oy;
      const lifted = l.g.position.y / l.lift;
      const o = Math.min(1, Math.max(0, (lifted - 0.3) * 3)) * (1 - dive) * (v.z < 1 ? 1 : 0);
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      el.style.setProperty('--o', o.toFixed(3));
    }

    // Hail
    hailK += ((hailOn ? 1 : 0) - hailK) * (1 - Math.exp(-dt * 4));
    key.intensity = 2.6 - hailK * 1.5;
    hemi.intensity = 0.55 - hailK * 0.2;
    rimLight.intensity = 2.2 + hailK * 2.2;
    const dist = camera.position.length();
    (scene.fog as T.Fog).near = Math.max(6, dist + 5) - hailK * 6;
    (scene.fog as T.Fog).far = dist + 24;
    ringMat.opacity = hailK * 0.9 * span(spread, 0.15, 0.6);
    if (hailOn) {
      spawnAcc += dt * 95;
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        const q = h.find((s) => !s.on);
        if (!q) break;
        q.on = true;
        q.x = (rnd() - 0.5) * 4.6;
        q.z = (rnd() - 0.5) * 4.2;
        q.y = 8 + rnd() * 3;
        q.vx = (rnd() - 0.5) * 0.4;
        q.vz = (rnd() - 0.5) * 0.4;
        q.vy = -3 - rnd() * 2;
        q.r = 0.05 + rnd() * 0.04;
        q.bounces = 0;
      }
    }
    const shY = layers[1].g.position.y;
    for (let i = 0; i < HAIL; i++) {
      const q = h[i];
      if (q.on) {
        q.vy -= 15 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        const onRoof = Math.abs(q.x) < HW && Math.abs(q.z) < HALF;
        const floor = onRoof ? surfaceY(q.z) + q.r : q.r * 0.5 + 0.02;
        if (q.y < floor && q.vy < 0) {
          q.y = floor;
          if (onRoof && q.bounces === 0) {
            const side = q.z >= 0 ? 0 : 1;
            const di = dentNext[side]++ % DENTS;
            const d = dents[side][di];
            d.x = Math.abs(q.x) < HW - 0.05 ? q.x : 0;
            d.z = Math.abs(q.z) / COS;
            d.born = t;
            d.on = true;
            glPos.set([q.x, q.y + 0.04 + shY * 0, q.z], glNext * 3);
            glBorn[glNext] = t;
            glNext = (glNext + 1) % GL;
            glGeo.attributes.position.needsUpdate = true;
            glGeo.attributes.born.needsUpdate = true;
          }
          q.vy = -q.vy * 0.4;
          q.vx += (rnd() - 0.5) * 0.8;
          q.vz += (rnd() - 0.5) * 0.8;
          q.bounces++;
          if (q.bounces > 2 || !onRoof) q.on = false;
        }
        tmp.position.set(q.x, q.y, q.z);
        tmp.scale.setScalar(q.r);
      } else {
        tmp.position.set(0, -50, 0);
        tmp.scale.setScalar(0.0001);
      }
      tmp.updateMatrix();
      hailMesh.setMatrixAt(i, tmp.matrix);
    }
    hailMesh.instanceMatrix.needsUpdate = true;
    glMat.uniforms.uTime.value = t;

    // Dents ease in with age and fade out when hail is switched off
    const keep = hailOn ? 1 : Math.max(0, 1 - (1 - hailK) * 1.6);
    dentMesh.forEach((m, s) => {
      dents[s].forEach((d, i) => {
        const a = d.on ? Math.min(1, (t - d.born) / 0.12) * keep : 0;
        tmp.position.set(d.x, SH_Y + SH_TOP * 0.6, d.z);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.set(0.12 * a, 0.02 * a, 0.12 * a);
        tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    });
    tmp.rotation.set(0, 0, 0);
  });

  return st.handle;
}
