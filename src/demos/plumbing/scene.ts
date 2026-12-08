/*
  Kettle Creek Plumbing: a three-branch pipe manifold, modeled from primitives and lit like a product shot.
  Scroll (0 → 1 across the pinned hero): every part floats exploded → parts slide home and click in → the valves
  open and water runs through (shader glint + motes) → the gauge climbs and a pin on one union glows cobalt.
  The Leak button (window event 'demo:leak', detail boolean) loosens that union and drips; releasing it turns a wrench.
*/
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const COBALT = 0x1f3fa8;
const BRASS = 0xc8902e;
const INK = 0x14213d;
const PORCELAIN = 0xfafbfd;
const R = 0.12; // pipe radius
type V3 = [number, number, number];

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.05, envIntensity: 1.25 });
  const { scene, camera, renderer } = st;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // ---------- Materials ----------
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const brass = new THREE.MeshPhysicalMaterial({ color: BRASS, metalness: 1, roughness: 0.28, clearcoat: 0.3 });
  const enamel = new THREE.MeshPhysicalMaterial({ color: COBALT, roughness: 0.3, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const porcelain = new THREE.MeshStandardMaterial({ color: PORCELAIN, roughness: 0.55 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1 });

  const root = new THREE.Group();
  scene.add(root);

  // ---------- Geometry helpers ----------
  const tube = (a: V3, b: V3, r = R) => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 24, r, 32, false);
  const hexNut = (r = 0.2, h = 0.13) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const hole = new THREE.Path();
    hole.absarc(0, 0, R + 0.006, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 24 });
    g.translate(0, 0, -h / 2);
    g.rotateX(-Math.PI / 2); // axis now along Y
    return g;
  };
  const collar = (r: number, h: number) => {
    const p = [[R + 0.006, -h / 2], [r - 0.02, -h / 2], [r, -h / 2 + 0.02], [r, h / 2 - 0.02], [r - 0.02, h / 2], [R + 0.006, h / 2]];
    return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 48);
  };
  const dome = () => {
    const r0 = R + 0.05;
    const p = [new THREE.Vector2(r0, -0.12), new THREE.Vector2(r0, 0)];
    for (let k = 1; k <= 10; k++) {
      const a = (k / 10) * (Math.PI / 2);
      p.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0 * 0.85));
    }
    return new THREE.LatheGeometry(p, 48);
  };
  const flange = () => {
    const p = [[0, 0], [0.42, 0], [0.42, 0.06], [0.2, 0.08], [0.17, 0.2], [0.17, 0.3], [0, 0.3]];
    return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 48);
  };
  const stadium = (L: number, r: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, -r);
    s.lineTo(L, -r);
    s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(0, r);
    s.absarc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4, curveSegments: 20 });
    g.translate(0, 0, -0.025);
    return g;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: V3 = [0, 0, 0]) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(...pos);
    o.castShadow = true;
    return o;
  };

  // ---------- Parts: each has a home centre, an exploded offset and a slow spin ----------
  interface Part { g: THREE.Group; c: V3; ex: V3; spin: number; axis: 'x' | 'y' | 'z'; i: number }
  const parts: Part[] = [];
  const mk = (c: V3, ex: V3, spin = 0.6, axis: 'x' | 'y' | 'z' = 'y') => {
    const g = new THREE.Group();
    g.position.set(...c);
    root.add(g);
    const part = { g, c, ex, spin, axis, i: parts.length };
    parts.push(part);
    return g;
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uFlow: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(COBALT) } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFlow; uniform float uTime; uniform vec3 uColor;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main() {
        float f = (vW.x + 2.5) / 5.0 + max(vW.y - 0.9, 0.0) * 0.12;
        float front = uFlow * 1.5;
        float mask = 1.0 - smoothstep(front - 0.1, front, f);
        float band = 0.5 + 0.5 * sin(f * 38.0 - uTime * 3.2 + vUv.y * 6.2832);
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - abs(dot(V, normalize(vN))), 2.2);
        float glint = pow(band, 5.0) * (0.45 + fres);
        vec3 col = mix(uColor, vec3(1.0), glint * 0.65);
        float a = mask * (0.2 + 0.26 * band + 0.4 * fres);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
        #include <colorspace_fragment>
      }`,
  });
  const wet = (g: THREE.Group, a: V3, b: V3) => g.add(new THREE.Mesh(tube(a, b, R + 0.005), waterMat));
  const pipe = (g: THREE.Group, a: V3, b: V3, water = true) => {
    g.add(mesh(tube(a, b), chrome));
    if (water) wet(g, a, b);
  };

  // Main header: chrome pipe, three tee collars, two end caps
  const main = mk([0, 0.9, 0], [0, 0.5, -1.2], 0, 'x');
  pipe(main, [-2.5, 0, 0], [2.5, 0, 0]);
  [-1.5, 0, 1.5].forEach((x, k) => {
    const t = mk([x, 0.9, 0], [0, 1.1 + k * 0.1, 0.6], 0.5, 'y');
    const c = mesh(collar(0.2, 0.34), brass);
    c.rotation.z = Math.PI / 2;
    t.add(c);
    const ring = mesh(new THREE.TorusGeometry(0.2, 0.03, 16, 48), brass, [0, 0, 0]);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = 0.17;
    t.add(ring);
  });
  [-1, 1].forEach((s) => {
    const cap = mk([s * 2.35, 0.9, 0], [s * 2.3, 0.2, 0.8], 1.2 * s, 'x');
    const c = mesh(dome(), brass);
    c.rotation.z = -s * Math.PI / 2;
    cap.add(c);
    const nut = mesh(hexNut(0.2, 0.14), brass, [-s * 0.18, 0, 0]);
    nut.rotation.z = Math.PI / 2;
    cap.add(nut);
  });

  // Legs: floor flange + vertical pipe holding the header up
  [-1, 1].forEach((s) => {
    const leg = mk([s * 2.0, 0.45, 0], [s * 1.0, 0, 1.6], 0, 'y');
    const f = mesh(flange(), brass, [0, -0.45, 0]);
    leg.add(f);
    leg.add(mesh(tube([0, -0.15, 0], [0, 0.45, 0]), chrome));
  });

  // Valve: brass ball body, two hex nuts, packing nut, cobalt enamel lever
  const valve = (c: V3, ex: V3, closed: number) => {
    const g = mk(c, ex, 0.9, 'y');
    const body = mesh(new THREE.SphereGeometry(0.27, 48, 32), brass);
    body.scale.set(1, 0.9, 1);
    g.add(body);
    [-1, 1].forEach((s) => g.add(mesh(hexNut(0.19, 0.12), brass, [0, s * 0.31, 0])));
    [-1, 1].forEach((s) => g.add(mesh(collar(0.15, 0.07), brass, [0, s * 0.4, 0])));
    const stem = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 24), chrome, [0, 0, 0.3]);
    stem.rotation.x = Math.PI / 2;
    g.add(stem);
    const pack = mesh(hexNut(0.1, 0.07), brass, [0, 0, 0.22]);
    pack.rotation.x = Math.PI / 2;
    g.add(pack);
    const handle = new THREE.Group();
    handle.position.z = 0.48;
    handle.add(mesh(stadium(0.8, 0.065), enamel));
    const hub = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 32), enamel);
    hub.rotation.x = Math.PI / 2;
    handle.add(hub);
    handle.rotation.z = closed;
    g.add(handle);
    return { g, handle, closed };
  };

  // Branch A (left): lower pipe, valve, upper pipe + cap
  const lowA = mk([-1.5, 1.2, 0], [-0.5, 1.0, 1.2], 0.4, 'y');
  pipe(lowA, [0, -0.3, 0], [0, 0.3, 0]);
  const vA = valve([-1.5, 1.85, 0], [-0.9, 1.5, 1.8], 0);
  const upA = mk([-1.5, 2.6, 0], [-0.3, 2.0, 0.9], 0.5, 'y');
  pipe(upA, [0, -0.4, 0], [0, 0.35, 0]);
  const capA = mesh(dome(), brass, [0, 0.35, 0]);
  upA.add(capA);

  // Branch B (centre): lower pipe, union (hex nut between two collars), stem, gauge
  const lowB = mk([0, 1.35, 0], [0, 1.1, 1.6], 0.4, 'y');
  pipe(lowB, [0, -0.45, 0], [0, 0.45, 0]);
  const uB = mk([0, 1.95, 0], [0.4, 1.5, 2.2], 1.4, 'y');
  uB.add(mesh(hexNut(0.2, 0.13), brass));
  [-1, 1].forEach((s) => uB.add(mesh(collar(0.17, 0.1), brass, [0, s * 0.14, 0])));
  const stemB = mk([0, 2.32, 0], [0, 1.7, 1.2], 0.6, 'y');
  pipe(stemB, [0, -0.2, 0], [0, 0.2, 0], false);

  // Gauge: canvas dial, brass bezel, glass lens, needle driven by pressure
  const dial = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#FAFBFD';
    g.fillRect(0, 0, 512, 512);
    g.translate(256, 256);
    g.strokeStyle = '#1F3FA8';
    g.lineWidth = 16;
    g.beginPath();
    g.arc(0, 0, 196, (135 * Math.PI) / 180, (315 * Math.PI) / 180);
    g.stroke();
    g.strokeStyle = '#14213D';
    g.fillStyle = '#14213D';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '600 30px sans-serif';
    for (let i = 0; i <= 10; i++) {
      const a = ((135 + i * 27) * Math.PI) / 180;
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      g.lineWidth = i % 5 === 0 ? 7 : 4;
      g.beginPath();
      g.moveTo(cx * 218, sy * 218);
      g.lineTo(cx * 240, sy * 240);
      g.stroke();
      if (i % 2 === 0) g.fillText(String(i * 10), cx * 160, sy * 160);
    }
    g.font = '600 26px sans-serif';
    g.fillText('PSI', 0, 96);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const gauge = mk([0, 2.95, 0], [0, 2.0, 2.6], 0.5, 'z');
  const bezel = mesh(new THREE.TorusGeometry(0.46, 0.055, 24, 96), brass, [0, 0, 0.07]);
  gauge.add(bezel);
  const can = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 64), chrome);
  can.rotation.x = Math.PI / 2;
  gauge.add(can);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.43, 64), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.6 }));
  face.position.z = 0.081;
  gauge.add(face);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.44, 64), lens);
  glass.position.z = 0.125;
  gauge.add(glass);
  const needle = new THREE.Group();
  needle.position.z = 0.1;
  needle.add(mesh(new RoundedBoxGeometry(0.03, 0.36, 0.012, 2, 0.006), enamel, [0, 0.12, 0]));
  const needleHub = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24), brass);
  needleHub.rotation.x = Math.PI / 2;
  needle.add(needleHub);
  gauge.add(needle);
  gauge.add(mesh(collar(0.16, 0.1), brass, [0, -0.49, 0]));

  // Branch C (right): lower pipe, union (the leak joint), valve, upper pipe + cap
  const lowC = mk([1.5, 1.175, 0], [0.4, 1.0, 1.1], 0.4, 'y');
  pipe(lowC, [0, -0.275, 0], [0, 0.275, 0]);
  const uC = mk([1.5, 1.65, 0], [0.7, 1.5, 2.0], 1.2, 'y');
  [-1, 1].forEach((s) => uC.add(mesh(collar(0.17, 0.1), brass, [0, s * 0.15, 0])));
  const nutC = new THREE.Group();
  nutC.add(mesh(hexNut(0.21, 0.14), brass));
  uC.add(nutC);
  const pin = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.016, 12, 64), new THREE.MeshBasicMaterial({ color: COBALT, transparent: true, opacity: 0 }));
  pin.rotation.x = Math.PI / 2;
  uC.add(pin);
  const vC = valve([1.5, 2.25, 0], [1.0, 1.4, 1.7], Math.PI);
  const upC = mk([1.5, 2.8, 0], [0.3, 2.1, 0.8], 0.5, 'y');
  pipe(upC, [0, -0.15, 0], [0, 0.25, 0]);
  upC.add(mesh(dome(), brass, [0, 0.25, 0]));

  // Wrench (only visible while tightening the leaking union)
  const wrenchShape = new THREE.Shape();
  wrenchShape.absarc(0, 0, 0.34, 0.27, Math.PI * 2 - 0.27, false);
  wrenchShape.lineTo(1.5, -0.09);
  wrenchShape.lineTo(1.5, 0.09);
  wrenchShape.closePath();
  const wh = new THREE.Path();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    i ? wh.lineTo(Math.cos(a) * 0.215, Math.sin(a) * 0.215) : wh.moveTo(Math.cos(a) * 0.215, Math.sin(a) * 0.215);
  }
  wrenchShape.holes.push(wh);
  const wg = new THREE.ExtrudeGeometry(wrenchShape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 32 });
  wg.translate(0, 0, -0.035);
  wg.rotateX(-Math.PI / 2);
  const wrench = new THREE.Group();
  wrench.add(mesh(wg, chrome));
  wrench.position.set(1.5, 1.65, 0);
  wrench.visible = false;
  root.add(wrench);

  // ---------- Leak: instanced drips, a growing puddle ----------
  const dripMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transmission: 1, thickness: 0.2, ior: 1.33, transparent: true });
  const DRIPS = 16;
  const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 16, 12), dripMat, DRIPS);
  drips.frustumCulled = false;
  scene.add(drips);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), new THREE.MeshPhysicalMaterial({ color: COBALT, roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 }));
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(1.62, 0.004, 0.14);
  scene.add(puddle);

  // Flow motes: small points riding the water along the header
  const MOTES = 260;
  const seeds = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) seeds[i] = Math.random();
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
  moteGeo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uFlow: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uColor: { value: new THREE.Color(COBALT) } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime; uniform float uPx; uniform float uFlow; varying float vA;
      void main() {
        float along = fract(seed * 3.7 + uTime * (0.08 + seed * 0.07));
        float x = -2.4 + along * 4.8;
        float ang = seed * 80.0 + uTime * 2.0;
        float r = 0.17 + 0.14 * fract(seed * 9.1);
        vec3 p = vec3(x, 0.9 + cos(ang) * r, sin(ang) * r);
        vA = sin(along * 3.14159) * smoothstep(0.02, 0.5, uFlow * 1.5 - (x + 2.5) / 5.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (3.0 + seed * 4.0) * uPx * (10.0 / -mv.z) * 2.4;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.15, d) * vA * 0.8;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  root.add(motes);

  // ---------- Floor shadow + lights ----------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    r.addColorStop(0, 'rgba(20,33,61,0.34)');
    r.addColorStop(1, 'rgba(20,33,61,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.002;
  scene.add(blob);

  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(COBALT, 3.2);
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xeef1f5, 0.5));

  // ---------- Leak toggle ----------
  let leaking = false;
  let wrenchT = 1; // 0 → 1 while tightening
  addEventListener('demo:leak', (e) => {
    const on = (e as CustomEvent<boolean>).detail;
    if (leaking && !on) wrenchT = 0;
    leaking = on;
  });
  let loose = 0;
  let spill = 0;
  const m4 = new THREE.Object3D();

  // ---------- Frame ----------
  const look = new THREE.Vector3();
  const tgt = new THREE.Vector3();
  const ease = (x: number) => x * x * (3 - 2 * x);
  st.onFrame((t, dt, p) => {
    const narrow = camera.aspect < 0.9;
    const exK = narrow ? 0.5 : 0.6;

    // Assembled at rest, comes apart at p .08-.26, then re-seats part by part, done by p .6
    let allIn = 1;
    for (const part of parts) {
      const a = 1 - span(p, 0.08, 0.26) * (1 - ease(span(p, 0.3 + part.i * 0.02, 0.5 + part.i * 0.02)));
      allIn = Math.min(allIn, a);
      const k = 1 - a;
      part.g.position.set(
        part.c[0] + part.ex[0] * k * exK,
        part.c[1] + part.ex[1] * k * (narrow ? 0.7 : 0.4) + Math.sin(t * 0.8 + part.i) * 0.06 * k,
        part.c[2] + part.ex[2] * k * exK,
      );
      part.g.rotation[part.axis] = part.spin * k * 3 + Math.sin(t * 0.5 + part.i * 2) * 0.12 * k;
    }
    const click = Math.sin(span(p, 0.56, 0.66) * Math.PI);
    root.scale.setScalar(1 + click * 0.03);

    // Valves open, then water runs
    const open = span(p, 0.62, 0.74);
    vA.handle.rotation.z = vA.closed + open * (Math.PI / 2 - vA.closed);
    vC.handle.rotation.z = vC.closed + open * (Math.PI / 2 - vC.closed);
    const flow = span(p, 0.66, 0.9);
    waterMat.uniforms.uFlow.value = flow;
    waterMat.uniforms.uTime.value = t;
    moteMat.uniforms.uFlow.value = flow;
    moteMat.uniforms.uTime.value = t;

    // Leak loosens the union, drips fall, puddle grows; releasing turns the wrench
    if (wrenchT < 1) wrenchT = Math.min(1, wrenchT + dt / 1.5);
    const looseTarget = leaking ? 1 : 0;
    loose += (looseTarget - loose) * (1 - Math.exp(-dt * (leaking ? 4 : 2.2)));
    nutC.position.y = loose * 0.1;
    nutC.rotation.y = loose * 1.3 + (leaking ? Math.sin(t * 40) * 0.01 : 0);
    const swing = wrenchT < 1 ? Math.sin(wrenchT * Math.PI * 3) : 0;
    wrench.visible = wrenchT < 1 && allIn > 0.99;
    wrench.rotation.y = swing * 0.5;
    wrench.position.y = uC.position.y;
    if (wrenchT < 1) nutC.rotation.y = loose * 1.3 - swing * 0.2;
    spill = Math.max(0, Math.min(1, spill + (leaking && allIn > 0.99 ? dt * 0.12 : -dt * 0.5)));
    puddle.scale.setScalar(0.001 + spill * 2.4);
    const dripping = loose > 0.35 && allIn > 0.99;
    for (let i = 0; i < DRIPS; i++) {
      const ph = (t * 0.9 + i / DRIPS) % 1;
      const fall = ph * ph;
      m4.position.set(1.62 + (i % 3) * 0.01, 1.58 - fall * 1.56, 0.14);
      m4.scale.set(1, dripping ? 1 + ph * 0.8 : 0.0001, 1);
      m4.updateMatrix();
      drips.setMatrixAt(i, m4.matrix);
    }
    drips.instanceMatrix.needsUpdate = true;

    // Gauge: pressure climbs with the water, sags while leaking
    const pressure = Math.max(0.04, flow * 0.72 - loose * 0.5 + Math.sin(t * 2.1) * 0.006 * flow);
    needle.rotation.z += (2.356 - pressure * 4.712 - needle.rotation.z) * (1 - Math.exp(-dt * 6));

    // Hotspot pin on the leak union
    const pinOn = span(p, 0.8, 0.9);
    const pulse = 1 + Math.sin(t * (leaking ? 9 : 3)) * (leaking ? 0.14 : 0.06);
    pin.scale.setScalar(pulse * (0.9 + pinOn * 0.1));
    (pin.material as THREE.MeshBasicMaterial).opacity = Math.max(pinOn * 0.85, leaking ? 1 : 0);

    // Camera: gentle 3/4 sway, pointer tilts ±5°, scene settles to the middle as the headline fades
    const az = 0.42 + Math.sin(t * 0.3) * 0.1 + st.look.x * 0.087 + p * 0.16;
    const dist = Math.max(10.2, ((narrow ? 6.4 : 5.8) + 3.4 * exK * (1 - allIn)) / (0.536 * camera.aspect)) * (1 + 0.12 * (1 - span(p, 0, 0.3)) + 0.3 * (1 - allIn) - 0.1 * span(p, 0.86, 1));
    const h = 3.4 - st.look.y * 0.9 + p * 0.4;
    camera.position.lerp(tgt.set(Math.sin(az) * dist, h, Math.cos(az) * dist), 1 - Math.exp(-dt * 6));
    const drop = narrow ? 0 : (1 - span(p, 0.04, 0.3)) * -1.1;
    look.lerp(tgt.set(0, 1.55 - drop * 1 + (1 - allIn) * 0.5, 0), 1 - Math.exp(-dt * 6));
    camera.lookAt(look);
  });

  return st.handle;
}
