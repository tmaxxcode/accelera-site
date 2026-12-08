/*
  Lantern Hill Climate Co.: a cold-climate heat pump, modeled from primitives, rendered like a product shot.
  Scroll (0 → 1 across the pinned hero): turntable → the unit comes apart (guard and fan rise, louver
  panels slide out, the coil and compressor light up) → the camera moves in on the compressor → it settles.
  The Heat / Cool toggle (window event 'demo:mode') swaps the airflow and rim light between ember and ice.
*/
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const EMBER = 0xf2707a;
const ICE = 0x8fcde3;

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.05, envIntensity: 0.9 });
  const { THREE, scene, camera } = st;

  // ---------- Materials ----------
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xd9dfe0, roughness: 0.42, metalness: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const post = new THREE.MeshPhysicalMaterial({ color: 0xc9cfd0, roughness: 0.4, metalness: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const louver = new THREE.MeshStandardMaterial({ color: 0x7b8589, roughness: 0.45, metalness: 0.7 });
  const wire = new THREE.MeshStandardMaterial({ color: 0x9aa5a8, roughness: 0.28, metalness: 1 });
  const blade = new THREE.MeshPhysicalMaterial({ color: 0x1d2b30, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc27a4e, roughness: 0.3, metalness: 1 });
  const fin = new THREE.MeshStandardMaterial({ color: 0xb9c3c6, roughness: 0.35, metalness: 0.9 });
  const compressorMat = new THREE.MeshPhysicalMaterial({ color: 0x20262a, roughness: 0.22, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.1 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x4f5759, roughness: 0.95, metalness: 0 });
  const foam = new THREE.MeshStandardMaterial({ color: 0x15191b, roughness: 0.85 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x0c1a1f, emissive: ICE, emissiveIntensity: 2.2, roughness: 0.4 });

  const unit = new THREE.Group();
  scene.add(unit);

  const W = 1.6; // cabinet width / depth
  const H = 1.5; // cabinet height
  const base = 0.12;

  // ---------- Pad and soft contact shadow ----------
  const pad = new THREE.Mesh(new RoundedBoxGeometry(W + 0.5, 0.14, W + 0.5, 4, 0.04), concrete);
  pad.position.y = 0.07;
  unit.add(pad);
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,0.55)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.6, W * 2.6), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  unit.add(shadow);

  const body = new THREE.Group();
  body.position.y = 0.14 + base;
  unit.add(body);

  // Base pan and top deck
  const pan = new THREE.Mesh(new RoundedBoxGeometry(W, base, W, 4, 0.03), foam);
  pan.position.y = -base / 2;
  body.add(pan);

  // ---------- Coil: stacked copper loops with aluminum fins (the inside, revealed on scroll) ----------
  const coil = new THREE.Group();
  body.add(coil);
  const inset = 0.2;
  const half = W / 2 - inset;
  const loopCurve = (() => {
    const pts: InstanceType<typeof THREE.Vector3>[] = [];
    const r = 0.18;
    const corners = [
      [half, half],
      [-half, half],
      [-half, -half],
      [half, -half],
    ];
    corners.forEach(([cx, cz], i) => {
      const a0 = (i * Math.PI) / 2;
      for (let k = 0; k <= 6; k++) {
        const a = a0 + (k / 6) * (Math.PI / 2);
        pts.push(new THREE.Vector3(cx - Math.sign(cx) * r + Math.cos(a) * r, 0, cz - Math.sign(cz) * r + Math.sin(a) * r));
      }
    });
    return new THREE.CatmullRomCurve3(pts, true);
  })();
  const loopGeo = new THREE.TubeGeometry(loopCurve, 96, 0.018, 8, true);
  const LOOPS = 11;
  for (let i = 0; i < LOOPS; i++) {
    const m = new THREE.Mesh(loopGeo, copper);
    m.position.y = 0.12 + (i * (H - 0.3)) / (LOOPS - 1);
    coil.add(m);
  }
  const finGeo = new THREE.BoxGeometry(0.006, H - 0.2, 0.09);
  const FINS = 34;
  const fins = new THREE.InstancedMesh(finGeo, fin, FINS * 4);
  const tmp = new THREE.Object3D();
  let n = 0;
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < FINS; i++) {
      const u = -half + 0.16 + (i / (FINS - 1)) * (2 * half - 0.32);
      tmp.position.set(0, (H - 0.2) / 2 + 0.05, 0);
      tmp.rotation.set(0, 0, 0);
      if (s === 0) tmp.position.set(u, tmp.position.y, half);
      if (s === 1) tmp.position.set(u, tmp.position.y, -half);
      if (s === 2) (tmp.position.set(half, tmp.position.y, u), (tmp.rotation.y = Math.PI / 2));
      if (s === 3) (tmp.position.set(-half, tmp.position.y, u), (tmp.rotation.y = Math.PI / 2));
      tmp.updateMatrix();
      fins.setMatrixAt(n++, tmp.matrix);
    }
  }
  coil.add(fins);

  // Compressor with a lit service band
  const compressor = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 8, 32), compressorMat);
  can.position.y = 0.38;
  compressor.add(can);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.012, 12, 64), glow);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.42;
  compressor.add(band);
  const feet = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.05, 32), post);
  feet.position.y = 0.04;
  compressor.add(feet);
  body.add(compressor);

  // ---------- Louver panels (one per side, slide outward on scroll) ----------
  const panels: { g: InstanceType<typeof THREE.Group>; dir: InstanceType<typeof THREE.Vector3> }[] = [];
  const SLATS = 36;
  const slatGeo = new THREE.BoxGeometry(W - 0.2, 0.01, 0.045);
  for (let s = 0; s < 4; s++) {
    const g = new THREE.Group();
    const slats = new THREE.InstancedMesh(slatGeo, louver, SLATS);
    for (let i = 0; i < SLATS; i++) {
      tmp.position.set(0, 0.1 + (i * (H - 0.2)) / (SLATS - 1), 0);
      tmp.rotation.set(-0.5, 0, 0);
      tmp.updateMatrix();
      slats.setMatrixAt(i, tmp.matrix);
    }
    g.add(slats);
    const rail = new THREE.Mesh(new RoundedBoxGeometry(W - 0.2, 0.06, 0.06, 2, 0.02), shell);
    g.add(rail);
    const rail2 = rail.clone();
    rail2.position.y = H - 0.02;
    g.add(rail2);
    const a = (s * Math.PI) / 2;
    const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    g.rotation.y = a;
    g.position.copy(dir).multiplyScalar(W / 2 - 0.03);
    body.add(g);
    panels.push({ g, dir });
  }

  // Corner posts
  for (const [x, z] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const p = new THREE.Mesh(new RoundedBoxGeometry(0.14, H + 0.02, 0.14, 3, 0.04), post);
    p.position.set((x * (W - 0.14)) / 2, H / 2, (z * (W - 0.14)) / 2);
    body.add(p);
  }

  // Brand plate: a thin lit line on the front post
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.05, 0.02, 2, 0.01), glow);
  plate.position.set(0, H - 0.18, W / 2 + 0.01);
  body.add(plate);

  // ---------- Top: deck, fan guard and fan (rise on scroll) ----------
  const top = new THREE.Group();
  top.position.y = H;
  body.add(top);
  const lid = new THREE.Shape();
  const L = W / 2 + 0.04;
  lid.moveTo(-L, -L);
  lid.lineTo(L, -L);
  lid.lineTo(L, L);
  lid.lineTo(-L, L);
  lid.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.64, 0, Math.PI * 2, true);
  lid.holes.push(hole);
  const deck = new THREE.Mesh(
    new THREE.ExtrudeGeometry(lid, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 48 }),
    post,
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = -0.03;
  top.add(deck);
  const guard = new THREE.Group();
  guard.position.y = 0.06;
  top.add(guard);
  for (let i = 1; i <= 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(i * 0.11, 0.008, 8, 96), wire);
    ring.rotation.x = Math.PI / 2;
    guard.add(ring);
  }
  for (let i = 0; i < 16; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.32, 6), wire);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = (i / 16) * Math.PI;
    guard.add(spoke);
  }
  const fan = new THREE.Group();
  fan.position.y = -0.02;
  top.add(fan);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.05, -0.04);
  bladeShape.bezierCurveTo(0.25, -0.12, 0.55, -0.1, 0.6, 0.02);
  bladeShape.bezierCurveTo(0.55, 0.12, 0.25, 0.1, 0.05, 0.04);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.01, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2 });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(bladeGeo, blade);
    b.rotation.x = Math.PI / 2 - 0.35;
    const holder = new THREE.Group();
    holder.rotation.y = (i / 3) * Math.PI * 2;
    holder.add(b);
    fan.add(holder);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 32), post);
  fan.add(hub);

  // Refrigerant lines out the back (one insulated)
  const lineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.35, 0.35, -W / 2),
    new THREE.Vector3(0.35, 0.35, -W / 2 - 0.25),
    new THREE.Vector3(0.35, 0.05, -W / 2 - 0.45),
    new THREE.Vector3(0.35, -0.1, -W / 2 - 0.9),
  ]);
  body.add(new THREE.Mesh(new THREE.TubeGeometry(lineCurve, 48, 0.04, 12), foam));
  const line2 = new THREE.CatmullRomCurve3(lineCurve.points.map((v) => v.clone().add(new THREE.Vector3(0.14, -0.05, 0))));
  body.add(new THREE.Mesh(new THREE.TubeGeometry(line2, 48, 0.018, 10), copper));

  // ---------- Airflow particles ----------
  const COUNT = 1400;
  const pos = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) seed[i] = Math.random();
  const airGeo = new THREE.BufferGeometry();
  airGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  airGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const airMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uHeat: { value: 0 }, uColor: { value: new THREE.Color(ICE) }, uLift: { value: 0 }, uPx: { value: st.renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uTime; uniform float uLift; uniform float uPx; uniform float uHeat;
      varying float vFade;
      void main() {
        // uTime is pre-integrated on the CPU at the mode's speed, so switching never jumps.
        float life = fract(seed * 7.13 + uTime * (0.6 + seed * 0.5));
        // Heat: a fast plume rising out of the fan.
        float aH = seed * 62.83 + life * 3.0;
        float rH = 0.12 + seed * 0.55 + life * 0.5;
        vec3 heat = vec3(cos(aH) * rH, 1.6 + uLift + life * 2.4, sin(aH) * rH);
        // Cool: slow frost settling down around the cabinet.
        float aC = seed * 62.83 + life * 0.7;
        float rC = 1.15 + fract(seed * 3.7) * 0.7;
        vec3 cool = vec3(cos(aC) * rC, 3.6 + uLift - life * 3.4, sin(aC) * rC);
        vec3 p = mix(cool, heat, uHeat);
        vFade = sin(life * 3.14159);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (12.0 + seed * 20.0) * uPx * (1.0 / -mv.z) * 3.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vFade * 0.35;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  });
  const air = new THREE.Points(airGeo, airMat);
  air.frustumCulled = false;
  unit.add(air);

  // ---------- Lights ----------
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(ICE, 2.4);
  rim.position.set(-4, 2.5, -3);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xdfe9ee, 0x0c2b33, 0.35));

  // ---------- Mode toggle ----------
  const target = new THREE.Color(ICE);
  let heatTarget = 0;
  let heat = 0;
  let airT = 0;
  const setMode = (m: string) => {
    target.set(m === 'heat' ? EMBER : ICE);
    heatTarget = m === 'heat' ? 1 : 0;
  };
  setMode(document.documentElement.dataset.mode ?? 'cool');
  addEventListener('demo:mode', (e) => setMode((e as CustomEvent<string>).detail));

  // ---------- Frame ----------
  camera.position.set(0, 3.4, camera.aspect < 0.9 ? 10.5 : 8.6);
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const narrow = () => camera.aspect < 0.9;
  st.onFrame((t, dt, p) => {
    const open = span(p, 0.12, 0.5) * (1 - span(p, 0.86, 1));
    const close = span(p, 0.48, 0.78) * (1 - span(p, 0.86, 1));

    // Turntable slows as the unit opens; pointer adds a little parallax.
    unit.rotation.y = -0.6 + t * 0.12 * (1 - open * 0.7) + p * 1.4 + st.look.x * 0.25;
    unit.rotation.x = st.look.y * 0.06;

    top.position.y = H + open * 0.95 + close * 2.2;
    coil.position.y = close * 1.0;
    coil.position.z = -close * 1.2;
    guard.position.y = 0.06 + open * 0.35;
    fan.rotation.y += dt * (2.2 + open * 4);
    for (const { g, dir } of panels) g.position.copy(dir).multiplyScalar(W / 2 - 0.03 + open * 0.6 + close * 0.7);
    coil.scale.setScalar(1 - open * 0.04);

    // Colour follows the mode
    airMat.uniforms.uColor.value.lerp(target, 1 - Math.exp(-dt * 4));
    rim.color.copy(airMat.uniforms.uColor.value);
    glow.emissive.copy(airMat.uniforms.uColor.value);
    heat += (heatTarget - heat) * (1 - Math.exp(-dt * 3));
    airT += dt * (0.08 + heat * 0.14);
    airMat.uniforms.uTime.value = airT;
    airMat.uniforms.uHeat.value = heat;
    copper.emissive.copy(airMat.uniforms.uColor.value).multiplyScalar(0.18 * open);
    airMat.uniforms.uLift.value = open * 0.95;

    // Camera: hero 3/4 view → close on the compressor → back out
    const far = narrow() ? 10.5 : 8.6;
    const near = narrow() ? 7.5 : 5.2;
    camPos.set(0, 3.4 + open * 0.4 + (2.6 - 3.4 - open * 0.4) * close, far + (near - far) * close);
    camLook.set(0, 1.0 + open * 0.45 + (0.5 - 1.0 - open * 0.45) * close, 0);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 6));
    camera.lookAt(camLook);
  });

  return st.handle;
}
