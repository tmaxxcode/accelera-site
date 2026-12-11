/*
  Ampere & Oak Electric: a 12-way breaker panel with a main, modeled from primitives, front-on and centered.
  Scroll (0 → 1 across the pinned hero): assembled and live → the door swings open and slides away → breakers and
  bus bars lift apart along z → current pulses run from the bus through each breaker down glowing wires → an
  inspection line sweeps the panel → it reassembles dead, then the breakers click on one by one.
  The load switch (window event 'demo:load', detail 'normal' | 'overload') turns the pulses filament-hot and trips
  one breaker (toggle falls to the middle, its circuit goes dark), then resets. Cursor throws sparks on the panel.
  Nothing pulses faster than about once a second; no flashing.
*/
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const CYAN = 0x1fd1f9;
const FIL = 0xf5e6b8;
const TRIP_IDX = 9;

function roundRect(p: THREE.Path, w: number, h: number, r: number, cy = 0) {
  const x = -w / 2;
  const y = cy - h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
}
function frameGeo(ow: number, oh: number, orad: number, iw: number, ih: number, irad: number, depth: number, icy = 0, bevel = 0.02) {
  const s = new THREE.Shape();
  roundRect(s, ow, oh, orad);
  const hole = new THREE.Path();
  roundRect(hole, iw, ih, irad, icy);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
}

const glowVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const glowFrag = /* glsl */ `
  uniform float uTime, uPower, uHot, uPhase, uSpeed, uMode, uBase;
  uniform vec3 uCyan, uFil;
  varying vec2 vUv;
  void main() {
    float u = uMode > 0.5 ? vUv.x : 1.0 - vUv.y;
    float f = fract(u * 1.5 - uTime * uSpeed + uPhase);
    float band = exp(-pow((f - 0.5) * 6.0, 2.0));
    float a = uPower * (uBase + band);
    vec3 c = mix(uCyan, uFil, uHot);
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.1, envIntensity: 1 });
  const { scene, camera, renderer } = st;
  scene.fog = new THREE.Fog(0x0f1b35, 16, 40);

  // ---------- Dark studio: cool softbox above, warm card left, cyan strip behind ----------
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), new THREE.MeshBasicMaterial({ color: 0x0b1530, side: THREE.BackSide })));
  const card = (w: number, h: number, c: number, k: number, x: number, y: number, z: number, look: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(...look);
    envScene.add(m);
  };
  card(12, 4, 0xdfe9ff, 5, 0, 10, 2, [0, 0, 0]);
  card(4, 9, FIL, 6, -10, 1, 4, [0, 0, 0]);
  card(14, 2, CYAN, 7, 0, -1, -10, [0, 0, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  const envRT = pm.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.9;

  // ---------- Materials ----------
  const steel = new THREE.MeshPhysicalMaterial({ color: 0x2c3f69, roughness: 0.55, metalness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const steelDoor = new THREE.MeshPhysicalMaterial({ color: 0x33497a, roughness: 0.5, metalness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.45 });
  const plate = new THREE.MeshStandardMaterial({ color: 0x1a2748, roughness: 0.8, metalness: 0.3 });
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0x1b2540, roughness: 0.45, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x080d1c, roughness: 0.6 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb8734a, roughness: 0.25, metalness: 1 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xece8df, roughness: 0.9 });
  const ink = new THREE.MeshStandardMaterial({ color: 0x1a2748, roughness: 0.9 });
  const brass = new THREE.MeshStandardMaterial({ color: FIL, roughness: 0.35, metalness: 0.9 });

  const unit = new THREE.Group();
  scene.add(unit);

  // Wall shadow and a soft halo behind the panel
  const radial = (stops: [number, string][]) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    stops.forEach(([o, col]) => r.addColorStop(o, col));
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  };
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 6.8),
    new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(2,6,16,0.7)'], [1, 'rgba(2,6,16,0)']]), transparent: true, depthWrite: false }),
  );
  shadow.position.set(0.05, -0.15, -0.35);
  unit.add(shadow);
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 8),
    new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.22, color: CYAN }),
  );
  halo.position.set(0, 0, -0.6);
  unit.add(halo);

  // ---------- Cabinet, back plate, door ----------
  const cab = new THREE.Group();
  unit.add(cab);
  cab.add(new THREE.Mesh(frameGeo(2.4, 3.2, 0.1, 2.2, 3.0, 0.05, 0.46), steel));
  const back = new THREE.Mesh(new RoundedBoxGeometry(2.3, 3.1, 0.06, 3, 0.02), plate);
  back.position.z = 0.03;
  cab.add(back);

  const hinge = new THREE.Group();
  hinge.position.set(-1.2, 0, 0.58);
  unit.add(hinge);
  const door = new THREE.Group();
  door.position.x = 1.2;
  hinge.add(door);
  door.add(new THREE.Mesh(frameGeo(2.4, 3.2, 0.1, 2.0, 2.62, 0.05, 0.04, 0.17, 0.015), steelDoor));
  const lab = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.26, 0.012, 2, 0.004), paper);
  lab.position.set(-0.45, -1.4, 0.045);
  door.add(lab);
  const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.018, 0.004), ink, 4);
  const o = new THREE.Object3D();
  for (let i = 0; i < 4; i++) {
    o.position.set(-0.55 + (i % 2) * 0.05, -1.33 - i * 0.04, 0.054);
    o.scale.set(1 - (i % 2) * 0.25, 1, 1);
    o.updateMatrix();
    lines.setMatrixAt(i, o.matrix);
  }
  door.add(lines);
  const latch = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.26, 0.05, 2, 0.02), brass);
  latch.position.set(1.0, -1.4, 0.06);
  door.add(latch);
  const doorLed = new THREE.MeshStandardMaterial({ color: 0x06222a, emissive: CYAN, emissiveIntensity: 2.4 });
  const dl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 12), doorLed);
  dl.position.set(0.85, 1.43, 0.05);
  door.add(dl);
  for (const y of [-1.2, 0, 1.2]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 14), brass);
    h.position.set(-1.2, y, 0.01);
    door.add(h);
  }

  // ---------- Bus bars (flat copper) and their glow ----------
  const glows: THREE.ShaderMaterial[] = [];
  const mkGlow = (mode: number, phase: number, base: number) => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 1 },
        uHot: { value: 0 },
        uPhase: { value: phase },
        uSpeed: { value: 0.5 },
        uMode: { value: mode },
        uBase: { value: base },
        uCyan: { value: new THREE.Color(CYAN) },
        uFil: { value: new THREE.Color(FIL) },
      },
      vertexShader: glowVert,
      fragmentShader: glowFrag,
    });
    glows.push(m);
    return m;
  };
  const bus = new THREE.Group();
  bus.position.z = 0.085;
  unit.add(bus);
  const busGlow: THREE.ShaderMaterial[] = [];
  for (const x of [-0.075, 0.075]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.95, 0.05), copper);
    b.position.set(x, -0.1, 0);
    bus.add(b);
    const gm = mkGlow(0, x < 0 ? 0 : 0.35, 0.1);
    busGlow.push(gm);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 1.95), gm);
    g.position.set(x, -0.1, 0.028);
    bus.add(g);
  }
  for (const y of [0.5, -0.1, -0.65]) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.1, 0.04, 2, 0.01), plastic);
    m.position.set(0, y, -0.005);
    bus.add(m);
  }

  // ---------- Breakers ----------
  interface Br {
    g: THREE.Group;
    tog: THREE.Group;
    togMat: THREE.MeshStandardMaterial;
    ledMat: THREE.MeshStandardMaterial;
    glow?: THREE.ShaderMaterial;
    wire?: THREE.Group;
    idx: number;
    row: number;
    z0: number;
    y: number;
    trip: number;
  }
  const brs: Br[] = [];
  const bodyGeo = new RoundedBoxGeometry(0.8, 0.3, 0.26, 3, 0.03);
  const slotGeo = new RoundedBoxGeometry(0.24, 0.21, 0.03, 2, 0.01);
  const togGeo = new RoundedBoxGeometry(0.09, 0.15, 0.08, 2, 0.02);
  const tipGeo = new THREE.BoxGeometry(0.07, 0.035, 0.084);
  const sheaths = [0xece8df, 0x0a1226, 0x1486a3, 0xc9b878, 0x6b7aa0];

  const mkBreaker = (idx: number, w: number, h: number, x: number, y: number, row: number, wide: boolean) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0.26);
    const body = new THREE.Mesh(wide ? new RoundedBoxGeometry(w, h, 0.28, 3, 0.03) : bodyGeo, plastic);
    g.add(body);
    const sl = new THREE.Mesh(wide ? new RoundedBoxGeometry(0.34, 0.27, 0.03, 2, 0.01) : slotGeo, slotMat);
    sl.position.set(wide ? 0 : -0.12, 0, 0.14);
    g.add(sl);
    const tog = new THREE.Group();
    tog.position.set(wide ? 0 : -0.12, 0, 0.15);
    const togMat = new THREE.MeshStandardMaterial({ color: 0x0a1226, roughness: 0.35, metalness: 0.2, emissive: CYAN, emissiveIntensity: 1.2 });
    const stick = new THREE.Mesh(togGeo, new THREE.MeshStandardMaterial({ color: 0x0f1a33, roughness: 0.35, metalness: 0.3 }));
    stick.position.y = 0.0;
    tog.add(stick);
    const tip = new THREE.Mesh(tipGeo, togMat);
    tip.position.set(0, 0.06, 0.0);
    tog.add(tip);
    if (wide) tog.scale.setScalar(1.5);
    g.add(tog);
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x06222a, emissive: CYAN, emissiveIntensity: 2.2 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, wide ? 0.2 : 0.14, 0.02), ledMat);
    led.position.set(wide ? 0.45 : 0.3, 0, 0.14);
    g.add(led);
    const tag = new THREE.Mesh(new THREE.BoxGeometry(wide ? 0.4 : 0.22, 0.014, 0.01), brass);
    tag.position.set(wide ? -0.35 : 0.1, -0.07, 0.14);
    g.add(tag);
    unit.add(g);
    const b: Br = { g, tog, togMat, ledMat, idx, row, z0: 0.26, y, trip: 0 };
    brs.push(b);
    return b;
  };
  mkBreaker(0, 1.3, 0.4, 0, 1.12, -1, true);

  const rows = [0.66, 0.35, 0.04, -0.27, -0.58, -0.89];
  let idx = 1;
  for (const side of [-1, 1]) {
    rows.forEach((y, r) => {
      const b = mkBreaker(idx, 0.8, 0.3, side * 0.56, y, r, false);
      // Wire out the outer side: sheath tube plus a slightly larger additive glow tube.
      const fan = y + 0.3;
      const pts = (
        [
          [0, 0, 0],
          [0.5, 0, 0],
          [1.3, fan * 0.4, 0.1],
          [2.4, fan * 0.9, -0.05],
          [3.6, fan * 1.4, 0.12],
          [5.8, fan * 1.9, 0],
        ] as number[][]
      ).map(([px, py, pz]) => new THREE.Vector3(px * side, py, pz));
      const curve = new THREE.CatmullRomCurve3(pts);
      const wg = new THREE.Group();
      wg.position.x = side * 0.4;
      wg.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, 140, 0.035, 8, false),
          new THREE.MeshStandardMaterial({ color: sheaths[idx % sheaths.length], roughness: 0.4, metalness: 0.1 }),
        ),
      );
      const gm = mkGlow(1, (r * 0.07 + (side > 0 ? 0.03 : 0)) % 1, 0.14);
      wg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 140, 0.05, 8, false), gm));
      b.g.add(wg);
      b.glow = gm;
      b.wire = wg;
      idx++;
    });
  }

  // ---------- Inspection sweep ----------
  const scanMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOp: { value: 0 }, uCyan: { value: new THREE.Color(CYAN) } },
    vertexShader: glowVert,
    fragmentShader: /* glsl */ `
      uniform float uOp; uniform vec3 uCyan; varying vec2 vUv;
      void main() {
        float d = abs(vUv.y - 0.5) * 2.0;
        float a = (exp(-d * d * 60.0) * 0.9 + exp(-d * d * 5.0) * 0.12) * uOp;
        gl_FragColor = vec4(uCyan, a);
        #include <colorspace_fragment>
      }`,
  });
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.7), scanMat);
  scan.position.z = 2.1;
  unit.add(scan);

  // ---------- Cursor sparks ----------
  const SN = 120;
  const sPos = new Float32Array(SN * 3);
  const sVel = new Float32Array(SN * 3);
  const sLife = new Float32Array(SN);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('life', new THREE.BufferAttribute(sLife, 1));
  const sparks = new THREE.Points(
    sGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPx: { value: renderer.getPixelRatio() }, uCol: { value: new THREE.Color(FIL) } },
      vertexShader: /* glsl */ `
        attribute float life; uniform float uPx; varying float vL;
        void main() {
          vL = life;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = 9.0 * uPx * life * (9.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; varying float vL;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vL;
          gl_FragColor = vec4(uCol, a);
          #include <colorspace_fragment>
        }`,
    }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sNext = 0;
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.6);
  const hit = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  let emitAcc = 0;
  let lx = 0;
  let ly = 0;

  // ---------- Lights ----------
  const key = new THREE.DirectionalLight(FIL, 2.6);
  key.position.set(-4, 3.5, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(CYAN, 3);
  rim.position.set(3, 2, -5);
  scene.add(rim);
  const fill = new THREE.PointLight(CYAN, 6, 14, 1.6);
  fill.position.set(3.2, -1.5, 3.5);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0x9fb4e8, 0x0f1b35, 0.5));

  // ---------- Load switch ----------
  let overload = false;
  let tripStart = 0;
  let hot = 0;
  let tNow = 0;
  const setLoad = (m: string) => {
    overload = m === 'overload';
    tripStart = tNow;
  };
  addEventListener('demo:load', (e) => setLoad((e as CustomEvent<string>).detail));
  setLoad(document.documentElement.dataset.load ?? 'normal');

  // ---------- Frame ----------
  const camPos = new THREE.Vector3();
  camera.position.set(0, 0, 10);
  const cyan = new THREE.Color(CYAN);
  const fil = new THREE.Color(FIL);
  const tmpC = new THREE.Color();
  const frames = brs.length;

  st.onFrame((t, dt, p) => {
    tNow = t;
    const aspect = camera.aspect;
    const narrow = aspect < 0.9;
    const dist = narrow ? Math.max(9.8, 3.9 / (0.536 * aspect)) : aspect < 1.4 ? 10.8 : 10.2;

    const doorOpen = span(p, 0.1, 0.28) * (1 - span(p, 0.92, 1));
    const doorAway = span(p, 0.3, 0.46) * (1 - span(p, 0.84, 0.92));
    const busLift = span(p, 0.22, 0.42) * (1 - span(p, 0.7, 0.8));
    const explode = Math.max(busLift, span(p, 0.26, 0.5) * (1 - span(p, 0.7, 0.8)));

    hinge.rotation.y = -1.9 * doorOpen;
    hinge.position.set(-1.2 - doorAway * 3.4, 0, 0.58 + doorAway * 0.8);
    bus.position.z = 0.085 + busLift * 0.55;
    cab.position.z = -explode * 0.35;
    halo.material.opacity = 0.2 + 0.1 * explode + 0.18 * span(p, 0.93, 1) + 0.12 * hot;
    (halo.material as THREE.MeshBasicMaterial).color.copy(cyan).lerp(fil, hot);
    rim.color.copy(cyan).lerp(fil, hot);
    fill.color.copy(cyan).lerp(fil, hot);

    // load mode
    hot += ((overload ? 1 : 0) - hot) * (1 - Math.exp(-dt * 2.5));
    const phase = (t - tripStart) % 6;
    const tripTarget = overload && phase > 1.2 && phase < 4.4 ? 1 : 0;
    const bright = 0.55 + 0.6 * span(p, 0.34, 0.5) * (1 - span(p, 0.66, 0.74));

    for (const b of brs) {
      b.trip += ((b.idx === TRIP_IDX ? tripTarget : 0) - b.trip) * (1 - Math.exp(-dt * 7));
      const r = Math.max(b.row, 0);
      const lift = span(p, 0.26 + r * 0.02, 0.46 + r * 0.02) * (1 - span(p, 0.7 + r * 0.012, 0.8 + r * 0.012));
      b.g.position.z = b.z0 + lift * (b.idx === 0 ? 1.6 : 1.25);

      // dead during reassembly, then clicked on one by one
      const tOn = 0.82 + (b.idx / frames) * 0.12;
      const on = 1 - span(p, 0.7, 0.76) * (1 - span(p, tOn, tOn + 0.02));
      const power = on * (1 - b.trip);
      const rot = (0.45 - 0.9 * on) * (1 - b.trip);
      b.tog.rotation.x += (rot - b.tog.rotation.x) * (1 - Math.exp(-dt * 14));
      b.togMat.emissiveIntensity = 0.15 + 1.6 * power;
      b.ledMat.emissiveIntensity = 0.1 + 2.3 * power;
      tmpC.copy(cyan).lerp(fil, hot);
      b.ledMat.emissive.copy(tmpC);
      b.togMat.emissive.copy(tmpC);
      if (b.glow) {
        const u = b.glow.uniforms;
        u.uPower.value = power * bright;
        const rv = 0.16 + 0.84 * span(p, 0.34 + r * 0.01, 0.54 + r * 0.01);
        b.wire!.scale.x = Math.max(0.001, rv);
      }
    }
    for (const gm of glows) {
      const u = gm.uniforms;
      u.uTime.value = t;
      u.uHot.value = hot;
      u.uSpeed.value = 0.4 + 0.9 * hot;
      u.uBase.value = (u.uMode.value > 0.5 ? 0.14 : 0.1) + 0.4 * hot;
    }
    for (const gm of busGlow) gm.uniforms.uPower.value = bright * (1 - span(p, 0.7, 0.76) * (1 - span(p, 0.85, 0.9)));

    // inspection sweep
    const sw = span(p, 0.58, 0.7);
    scan.position.y = 1.9 - sw * 3.8;
    scanMat.uniforms.uOp.value = Math.sin(Math.PI * Math.min(1, Math.max(0, (p - 0.58) / 0.12))) * 0.9;

    // light on the finale
    rim.intensity = 3 + 2.5 * span(p, 0.93, 1);
    fill.intensity = 6 + 6 * span(p, 0.93, 1);

    // pose: front-on, a slow sway while it opens, pointer tilt up to 6 degrees
    const open = Math.max(doorOpen, explode);
    unit.rotation.y = 0.1 * Math.sin(t * 0.3) + -0.42 * open * (1 - span(p, 0.8, 0.9)) + st.look.x * 0.105;
    unit.rotation.x = -0.06 * explode + st.look.y * 0.105;

    // camera: slow dolly, in on the lift
    const shift = narrow ? 0 : 0.2 * (1 - span(p, 0.04, 0.22));
    camPos.set(0, shift, dist + Math.sin(t * 0.22) * 0.3 - explode * 0.7);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 6));
    camera.lookAt(0, shift, 0);

    // sparks from the cursor ray on the panel (desktop only)
    if (!ctx.touch) {
      const speed = Math.hypot(st.look.x - lx, st.look.y - ly) / Math.max(dt, 1e-3);
      lx = st.look.x;
      ly = st.look.y;
      ndc.set(st.look.x, -st.look.y);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, hit) && Math.abs(hit.x) < 1.3 && Math.abs(hit.y) < 1.7) {
        emitAcc += Math.min(speed * 14, 10) * dt * 8;
        while (emitAcc >= 1) {
          emitAcc -= 1;
          const i = sNext;
          sNext = (sNext + 1) % SN;
          sPos[i * 3] = hit.x;
          sPos[i * 3 + 1] = hit.y;
          sPos[i * 3 + 2] = hit.z;
          sVel[i * 3] = (Math.random() - 0.5) * 2.4;
          sVel[i * 3 + 1] = 0.6 + Math.random() * 2;
          sVel[i * 3 + 2] = 0.4 + Math.random() * 1.4;
          sLife[i] = 1;
        }
      }
    }
    for (let i = 0; i < SN; i++) {
      if (sLife[i] <= 0) continue;
      sVel[i * 3 + 1] -= 6 * dt;
      sPos[i * 3] += sVel[i * 3] * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      sLife[i] = Math.max(0, sLife[i] - dt * 1.8);
    }
    sGeo.attributes.position.needsUpdate = true;
    sGeo.attributes.life.needsUpdate = true;
  });

  const base = st.handle;
  return {
    setActive: base.setActive,
    dispose() {
      base.dispose?.();
      envRT.dispose();
      pm.dispose();
    },
  };
}
