/*
  Driveway Mobile Mechanic: a front brake assembly modeled from primitives, rendered like a product shot.
  Scroll (0 → 1 across the pinned hero): assembled → the caliper lifts off and the pads, rotor, hub and lug
  nuts slide apart along the axle (the wheel group spins with scroll) → a diagnostic scan plane sweeps the axle
  and each part gets an OK / Worn tag → the camera moves in on the worn pads → everything goes back together
  and a wheel outline appears. "Run diagnostic" (window event 'demo:diag') runs the scan on its own, opens the
  assembly and swaps the worn pads for new ones.
  Axis convention: every part is built around local +Y (the axle, pointing out to the wheel); the assembly group
  is turned so +Y runs along world +X. Local +X is "up" for the caliper group, local Z is tangential.
*/
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const LIME = 0xc8f048;
const TAU = Math.PI * 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 26, exposure: 1.05, envIntensity: 1 });
  const { THREE, scene, camera, renderer } = st;

  // ---------- Studio: dark room with strip softboxes, baked to an env map for long highlights ----------
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x04060a);
  const strip = (w: number, h: number, x: number, y: number, z: number, c: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  strip(3.2, 12, -8, 2, 3, 0xffffff, 8);
  strip(2.4, 12, 8, 3, -1, 0xd6e4ff, 6);
  strip(16, 3, 0, 9, 0, 0xffffff, 6);
  strip(1.2, 9, 1, 1, -9, LIME, 1.4);
  strip(12, 1.2, 0, -2.5, 9, 0xe8eef6, 1.1);
  strip(1.4, 7, -7, 1, -6, 0xffffff, 1.6);
  strip(7, 6, 9, 1.5, 1.5, 0xffffff, 3.2);
  strip(5, 5, 7, 4, -4, 0xdce8ff, 2.4);
  strip(9, 5, 6, -0.5, -7, 0xffffff, 0.5);
  strip(4, 7, 8, 0, -3, 0xe6efff, 0.35);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.025).texture;
  scene.environmentIntensity = 1;

  // ---------- Diagnostic glow, patched into every part material ----------
  const scanU = {
    uN: { value: new THREE.Vector3(1, 0, 0) },
    uD: { value: 0 },
    uOn: { value: 0 },
    uC: { value: new THREE.Color(LIME) },
  };
  function scan<T extends InstanceType<typeof THREE.Material>>(m: T): T {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, scanU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vScanW;').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 scw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          scw = instanceMatrix * scw;
        #endif
        vScanW = (modelMatrix * scw).xyz;`,
      );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vScanW; uniform vec3 uN; uniform float uD; uniform float uOn; uniform vec3 uC;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float scd = dot(vScanW, uN) - uD;
          float scg = exp(-scd * scd / 0.006) * 1.5 + 0.07 * (1.0 - smoothstep(-0.04, 0.04, scd));
          totalEmissiveRadiance += uC * scg * uOn;`,
        );
    };
    m.customProgramCacheKey = () => 'scan';
    return m;
  }

  // ---------- Materials ----------
  // Fine concentric machining marks for the friction faces (UV = shape x/y, so repeat/offset map -1..1 to 0..1).
  const groove = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgb(138,138,138)';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 520; i++) {
      const r = 256 + Math.random() * 256;
      const v = 80 + Math.floor(Math.random() * 120);
      g.strokeStyle = `rgba(${v},${v},${v},0.55)`;
      g.lineWidth = 0.6 + Math.random() * 1.3;
      g.beginPath();
      g.arc(512, 512, r, 0, TAU);
      g.stroke();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.repeat.set(0.5, 0.5);
    tx.offset.set(0.5, 0.5);
    tx.anisotropy = 8;
    return tx;
  })();
  const iron = scan(new THREE.MeshPhysicalMaterial({ color: 0xdde3ea, metalness: 1, roughness: 0.34, roughnessMap: groove, bumpMap: groove, bumpScale: 0.35 }));
  const vaneMat = scan(new THREE.MeshStandardMaterial({ color: 0x8a919b, metalness: 0.9, roughness: 0.6 }));
  const hatMat = scan(new THREE.MeshPhysicalMaterial({ color: 0x4a5058, metalness: 0.8, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.4, anisotropy: 0.7, side: THREE.DoubleSide }));
  const hubMat = scan(new THREE.MeshPhysicalMaterial({ color: 0x848b95, metalness: 1, roughness: 0.38, side: THREE.DoubleSide }));
  const steel = scan(new THREE.MeshStandardMaterial({ color: 0xbcc3cc, metalness: 1, roughness: 0.28 }));
  const nutMat = scan(new THREE.MeshStandardMaterial({ color: 0xcfd6de, metalness: 1, roughness: 0.2, flatShading: true }));
  const enamel = scan(new THREE.MeshPhysicalMaterial({ color: 0xaedc2c, metalness: 0.15, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.07 }));
  const padBack = scan(new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.55 }));
  const fricIn = scan(new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.95 }));
  const fricOut = scan(new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.95 }));
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0f1114, roughness: 0.78 });
  const darkInsert = new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 0.6, metalness: 0.4 });
  const worn = new THREE.Color(0x0a0b0d);
  const fresh = new THREE.Color(0x3b4047);

  // ---------- Ground pad and soft shadow ----------
  const H = 1.62;
  const floor = new THREE.Group();
  scene.add(floor);
  const padGeo = new THREE.LatheGeometry(
    [new THREE.Vector2(0, 0), new THREE.Vector2(2.85, 0), new THREE.Vector2(2.92, 0.025), new THREE.Vector2(2.92, 0.07), new THREE.Vector2(2.86, 0.095), new THREE.Vector2(0, 0.095)].map((v) => v),
    96,
  );
  const ground = new THREE.Mesh(padGeo, new THREE.MeshPhysicalMaterial({ color: 0x10141c, metalness: 0.1, roughness: 0.85 }));
  floor.add(ground);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.007, 8, 160), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.55, toneMapped: false }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.097;
  floor.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.004, 8, 140), new THREE.MeshBasicMaterial({ color: 0x8794a6, transparent: true, opacity: 0.35, toneMapped: false }));
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.097;
  floor.add(ring2);
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 6, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,0.7)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.3, 0.1, 0);
  floor.add(shadow);

  // ---------- Assembly ----------
  const assembly = new THREE.Group();
  assembly.rotation.z = -Math.PI / 2;
  assembly.position.y = H;
  scene.add(assembly);

  const part = (parent: InstanceType<typeof THREE.Object3D>) => {
    const off = new THREE.Group();
    const spin = new THREE.Group();
    off.add(spin);
    parent.add(off);
    return { off, spin };
  };
  const anchor = (parent: InstanceType<typeof THREE.Object3D>, x: number, y: number, z = 0) => {
    const a = new THREE.Object3D();
    a.position.set(x, y, z);
    parent.add(a);
    return a;
  };

  // Axle: a splined stub behind the hub plus a thin guide line through the whole stack.
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 32), new THREE.MeshStandardMaterial({ color: 0x4a5059, metalness: 1, roughness: 0.4 }));
  axle.position.y = -0.85;
  assembly.add(axle);
  const guideMat = new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.15, toneMapped: false, depthWrite: false });
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 4.2, 6), guideMat);
  guide.position.y = 0.45;
  assembly.add(guide);

  // ---- Hub (lathe) with five studs ----
  const hub = part(assembly);
  const hubProfile = [
    [0, -0.24], [0.17, -0.24], [0.21, -0.2], [0.21, -0.07], [0.29, -0.05], [0.3, 0], [0.45, 0], [0.47, 0.02], [0.47, 0.085], [0.44, 0.1],
    [0.215, 0.1], [0.195, 0.115], [0.195, 0.16], [0.17, 0.2], [0.1, 0.215], [0, 0.215],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  hub.spin.add(new THREE.Mesh(new THREE.LatheGeometry(hubProfile, 72), hubMat));
  const studGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.44, 14);
  const studBase = new THREE.CylinderGeometry(0.032, 0.032, 0.045, 14);
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.25) / 5) * TAU;
    const s = new THREE.Mesh(studGeo, steel);
    s.position.set(Math.cos(a) * 0.34, 0.32, Math.sin(a) * 0.34);
    const b = new THREE.Mesh(studBase, steel);
    b.position.set(s.position.x, 0.12, s.position.z);
    hub.spin.add(s, b);
  }
  const hubAnchor = anchor(hub.off, 0.46, 0.05);

  // ---- Rotor: vented, cross-drilled disc on a hat ----
  const rotor = part(assembly);
  const plateShape = new THREE.Shape();
  plateShape.absarc(0, 0, 1, 0, TAU, false);
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.53, 0, TAU, true);
  plateShape.holes.push(bore);
  for (const [r, off] of [
    [0.74, 0],
    [0.88, 0.5],
  ]) {
    for (let i = 0; i < 24; i++) {
      const a = ((i + off) / 24) * TAU;
      const h = new THREE.Path();
      h.absarc(Math.cos(a) * r, Math.sin(a) * r, 0.028, 0, TAU, true);
      plateShape.holes.push(h);
    }
  }
  const plateGeo = new THREE.ExtrudeGeometry(plateShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.0035, bevelSegments: 1, curveSegments: 40 });
  plateGeo.rotateX(-Math.PI / 2);
  const plateIn = new THREE.Mesh(plateGeo, iron);
  plateIn.position.y = 0.21;
  const plateOut = new THREE.Mesh(plateGeo, iron);
  plateOut.position.y = 0.34;
  rotor.spin.add(plateIn, plateOut);

  const VANES = 38;
  const vanes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.11, 0.016), vaneMat, VANES);
  const tmp = new THREE.Object3D();
  for (let i = 0; i < VANES; i++) {
    const a0 = (i / VANES) * TAU;
    const x0 = Math.cos(a0) * 0.53;
    const z0 = Math.sin(a0) * 0.53;
    const x1 = Math.cos(a0 + 0.5);
    const z1 = Math.sin(a0 + 0.5);
    tmp.position.set((x0 + x1) / 2, 0.29, (z0 + z1) / 2);
    tmp.rotation.set(0, -Math.atan2(z1 - z0, x1 - x0), 0);
    tmp.scale.set(Math.hypot(x1 - x0, z1 - z0), 1, 1);
    tmp.updateMatrix();
    vanes.setMatrixAt(i, tmp.matrix);
  }
  rotor.spin.add(vanes);

  const hatShape = new THREE.Shape();
  hatShape.absarc(0, 0, 0.545, 0, TAU, false);
  const hatBore = new THREE.Path();
  hatBore.absarc(0, 0, 0.2, 0, TAU, true);
  hatShape.holes.push(hatBore);
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.25) / 5) * TAU;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.04, 0, TAU, true);
    hatShape.holes.push(h);
  }
  const hatGeo = new THREE.ExtrudeGeometry(hatShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 48 });
  hatGeo.rotateX(-Math.PI / 2);
  const hatPlate = new THREE.Mesh(hatGeo, hatMat);
  hatPlate.position.y = 0.105;
  const hatWall = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0.5, 0.1), new THREE.Vector2(0.548, 0.1), new THREE.Vector2(0.548, 0.235), new THREE.Vector2(0.5, 0.235), new THREE.Vector2(0.5, 0.1)], 96),
    hatMat,
  );
  rotor.spin.add(hatPlate, hatWall);
  const rotorAnchor = anchor(rotor.off, 0.99, 0.29);

  // ---- Lug nuts (hex lathe) and the wheel outline that appears at the end ----
  const lugs = part(assembly);
  const nutProfile = [[0, 0], [0.046, 0], [0.068, 0.028], [0.068, 0.088], [0.052, 0.104], [0, 0.104]].map(([r, y]) => new THREE.Vector2(r, y));
  const nutGeo = new THREE.LatheGeometry(nutProfile, 6).toNonIndexed();
  nutGeo.computeVertexNormals();
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.25) / 5) * TAU;
    const n = new THREE.Mesh(nutGeo, nutMat);
    n.position.set(Math.cos(a) * 0.34, 0.4, Math.sin(a) * 0.34);
    n.rotation.y = a;
    lugs.spin.add(n);
  }
  // Car wheel that slides onto the studs at the end: dark tire with a sidewall, alloy rim, five broad spokes.
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
  const alloy = new THREE.MeshPhysicalMaterial({ color: 0x8c949e, metalness: 1, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const accent = new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false });
  const wheel = new THREE.Group();
  const tireProfile = [[1.27, -0.27], [1.42, -0.32], [1.64, -0.29], [1.76, -0.2], [1.79, 0], [1.76, 0.2], [1.64, 0.29], [1.42, 0.32], [1.27, 0.27]].map(([r, y]) => new THREE.Vector2(r, y));
  wheel.add(new THREE.Mesh(new THREE.LatheGeometry(tireProfile, 120), tireMat));
  for (const y of [-0.12, 0, 0.12]) {
    const g = new THREE.Mesh(new THREE.TorusGeometry(1.775, 0.012, 6, 120), new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 1 }));
    g.rotation.x = Math.PI / 2;
    g.position.y = y;
    wheel.add(g);
  }
  const barrelProfile = [[1.22, -0.28], [1.3, -0.28], [1.31, -0.2], [1.27, -0.2], [1.26, 0.2], [1.31, 0.22], [1.3, 0.3], [1.22, 0.3], [1.2, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  wheel.add(new THREE.Mesh(new THREE.LatheGeometry(barrelProfile, 120), alloy));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.29, 0.007, 6, 160), accent);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.3;
  wheel.add(lip);
  // Hub bell (mounts against the hat) and a flat spoke plane out beyond the caliper.
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.54, 0.3, 64, 1, true), alloy);
  bell.position.y = -0.02;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.04, 64), alloy);
  plate.position.y = -0.17;
  const collar = new THREE.Mesh(new THREE.LatheGeometry([[0.55, 0.085], [0.76, 0.085], [0.76, 0.16], [0.55, 0.16], [0.55, 0.085]].map(([r, y]) => new THREE.Vector2(r, y)), 64), alloy);
  wheel.add(bell, plate, collar);
  const spokeShape = new THREE.Shape();
  spokeShape.moveTo(0.6, -0.14);
  spokeShape.lineTo(1.24, -0.2);
  spokeShape.lineTo(1.24, 0.2);
  spokeShape.lineTo(0.6, 0.14);
  spokeShape.closePath();
  const spokeGeo = new THREE.ExtrudeGeometry(spokeShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.025, bevelSegments: 3, curveSegments: 8 });
  spokeGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spokeGeo, alloy);
    sp.position.y = 0.1;
    const g = new THREE.Group();
    g.rotation.y = -((i + 0.25) / 5) * TAU;
    g.add(sp);
    wheel.add(g);
  }
  const ringAcc = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.006, 6, 96), accent);
  ringAcc.rotation.x = Math.PI / 2;
  ringAcc.position.y = 0.16;
  wheel.add(ringAcc);
  wheel.visible = false;
  lugs.spin.add(wheel);
  const lugAnchor = anchor(lugs.off, -0.34, 0.47);

  // ---- Caliper group (local +X = up), pads inside it ----
  const cal = new THREE.Group();
  cal.rotation.y = Math.PI + 0.32;
  assembly.add(cal);
  const calOff = new THREE.Group();
  cal.add(calOff);

  const rounded = (pts: [number, number][], r: number) => {
    const s = new THREE.Shape();
    const n = pts.length;
    const toward = (a: [number, number], b: [number, number]): [number, number] => {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [a[0] + ((b[0] - a[0]) / d) * r, a[1] + ((b[1] - a[1]) / d) * r];
    };
    for (let i = 0; i < n; i++) {
      const cur = pts[i];
      const p0 = toward(cur, pts[(i + n - 1) % n]);
      const p1 = toward(cur, pts[(i + 1) % n]);
      if (i === 0) s.moveTo(p0[0], p0[1]);
      else s.lineTo(p0[0], p0[1]);
      s.quadraticCurveTo(cur[0], cur[1], p1[0], p1[1]);
    }
    s.closePath();
    return s;
  };
  // Profile in (radial, axial): a C that wraps the rotor edge, open toward the axle.
  const calShape = rounded(
    [[0.58, 0.03], [1.2, 0.03], [1.2, 0.58], [0.58, 0.58], [0.58, 0.475], [1.06, 0.475], [1.06, 0.105], [0.58, 0.105]],
    0.075,
  );
  const calGeo = new THREE.ExtrudeGeometry(calShape, { depth: 0.52, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.02, bevelSegments: 6, curveSegments: 10 });
  calGeo.translate(0, 0, -0.26);
  calOff.add(new THREE.Mesh(calGeo, enamel));
  // Cooling slots, pistons with boots, mounting ears and bolts, bleeder, hose.
  for (let i = -1; i <= 1; i++) {
    const slot = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.2, 0.09, 2, 0.012), darkInsert);
    slot.position.set(1.19, 0.305, i * 0.14);
    calOff.add(slot);
  }
  for (const z of [-0.15, 0.15]) {
    const pis = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 40), steel);
    pis.position.set(0.82, 0.135, z);
    const boot = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 10, 48), rubber);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0.82, 0.13, z);
    calOff.add(pis, boot);
  }
  const hexGeo = new THREE.LatheGeometry([[0, 0], [0.045, 0], [0.055, 0.012], [0.055, 0.04], [0.04, 0.05], [0, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed();
  hexGeo.computeVertexNormals();
  const shankGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.34, 14);
  for (const z of [-0.37, 0.37]) {
    const ear = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.08, 0.15, 4, 0.03), enamel);
    ear.position.set(0.7, 0.068, z);
    const head = new THREE.Mesh(hexGeo, nutMat);
    head.scale.setScalar(1.7);
    head.position.set(0.7, 0.108, z);
    const shank = new THREE.Mesh(shankGeo, steel);
    shank.position.set(0.7, -0.1, z);
    calOff.add(ear, head, shank);
  }
  // Bleed nipple on top of the bridge: hex seat, stem, rubber cap.
  const bleedSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6), steel);
  bleedSeat.rotation.z = Math.PI / 2;
  bleedSeat.position.set(1.245, 0.17, -0.12);
  const bleeder = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.1, 12), steel);
  bleeder.rotation.z = Math.PI / 2;
  bleeder.position.set(1.32, 0.17, -0.12);
  const bleedCap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 12), rubber);
  bleedCap.rotation.z = Math.PI / 2;
  bleedCap.position.set(1.4, 0.17, -0.12);
  calOff.add(bleedSeat, bleeder, bleedCap);
  const hose = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([new THREE.Vector3(0.95, 0.0, 0.18), new THREE.Vector3(1.02, -0.2, 0.2), new THREE.Vector3(0.9, -0.5, 0.34), new THREE.Vector3(0.5, -0.78, 0.5)]),
      40,
      0.024,
      10,
    ),
    rubber,
  );
  const banjo = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 16), steel);
  banjo.position.set(0.95, 0.045, 0.18);
  calOff.add(hose, banjo);
  const calAnchor = anchor(calOff, 1.2, 0.31);

  // ---- Pads: steel backing plate + friction block (thinner and darker when worn) ----
  const sector = (r0: number, r1: number, a: number) => {
    const s = new THREE.Shape();
    s.moveTo(r0 * Math.cos(-a), r0 * Math.sin(-a));
    s.absarc(0, 0, r1, -a, a, false);
    s.lineTo(r0 * Math.cos(a), r0 * Math.sin(a));
    s.absarc(0, 0, r0, a, -a, true);
    return s;
  };
  const backGeo = new THREE.ExtrudeGeometry(sector(0.6, 0.98, 0.31), { depth: 0.026, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 24 });
  backGeo.rotateX(-Math.PI / 2);
  backGeo.translate(0, -0.075, 0);
  const fricShape = sector(0.635, 0.955, 0.285);
  const slot = new THREE.Path();
  slot.moveTo(0.7, -0.009);
  slot.lineTo(0.9, -0.009);
  slot.lineTo(0.9, 0.009);
  slot.lineTo(0.7, 0.009);
  slot.closePath();
  fricShape.holes.push(slot);
  const fricGeo = new THREE.ExtrudeGeometry(fricShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 24 });
  fricGeo.rotateX(-Math.PI / 2);
  fricGeo.translate(0, -0.045, 0);
  const makePad = (mat: InstanceType<typeof THREE.MeshStandardMaterial>) => {
    const g = new THREE.Group();
    const back = new THREE.Mesh(backGeo, padBack);
    const fric = new THREE.Mesh(fricGeo, mat);
    g.add(back, fric);
    return { g, fric };
  };
  const padIn = makePad(fricIn);
  const padOut = makePad(fricOut);
  padOut.g.rotation.x = Math.PI;
  cal.add(padIn.g, padOut.g);
  const padAnchor = anchor(padIn.g, 0.97, -0.04);

  // ---- Scan plane: a thin disc across the axle with a bright rim and range rings ----
  const scanMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uOn: scanU.uOn, uC: scanU.uC },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uOn; uniform vec3 uC;
      void main(){
        float r = length(vUv * 2.0 - 1.0);
        float edge = smoothstep(0.93, 0.985, r) * (1.0 - smoothstep(0.985, 1.0, r));
        float rings = 0.5 + 0.5 * cos(r * 62.0);
        float rg = smoothstep(0.88, 1.0, rings) * (1.0 - smoothstep(0.2, 0.98, r)) * 0.22;
        float fill = (1.0 - smoothstep(0.0, 1.0, r)) * 0.05;
        float a = (edge * 0.95 + rg + fill) * uOn;
        if (r > 1.0 || a < 0.002) discard;
        gl_FragColor = vec4(uC * a, a);
      }`,
  });
  const scanDisc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 128).rotateX(-Math.PI / 2), scanMat);
  scanDisc.visible = false;
  assembly.add(scanDisc);

  // ---------- Lights ----------
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(3, 6, 5);
  scene.add(key);
  const rimL = new THREE.DirectionalLight(LIME, 0.5);
  rimL.position.set(-4, 3, -5);
  scene.add(rimL);
  const fill = new THREE.DirectionalLight(0xb8c4d6, 1.4);
  fill.position.set(5, -1, 3);
  scene.add(fill);

  // ---------- Part tags (HTML labels in the stage, positioned from 3D anchors) ----------
  const root = host.closest<HTMLElement>('[data-hero]') ?? host;
  const tagDefs: { name: string; a: InstanceType<typeof THREE.Object3D> }[] = [
    { name: 'hub', a: hubAnchor },
    { name: 'rotor', a: rotorAnchor },
    { name: 'pads', a: padAnchor },
    { name: 'caliper', a: calAnchor },
    { name: 'bolts', a: lugAnchor },
  ];
  const tags = tagDefs
    .map((d) => ({ ...d, el: root.querySelector<HTMLElement>(`[data-part="${d.name}"]`), o: 0 }))
    .filter((t): t is typeof t & { el: HTMLElement } => !!t.el);

  // ---------- State: diagnostic toggle ----------
  let diagOn = document.documentElement.dataset.diag === 'on';
  let diag = diagOn ? 1 : 0;
  let tl = 99; // seconds since the last diagnostic run started
  addEventListener('demo:diag', (e) => {
    diagOn = (e as CustomEvent<boolean>).detail;
    tl = 0;
  });
  const SCAN_SECS = 2.6;
  const HOLD_SECS = 3;

  // ---------- Frame ----------
  const v = new THREE.Vector3();
  const axisN = new THREE.Vector3();
  const target = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const lookAt = new THREE.Vector3(0.3, H, 0);
  camera.position.set(9, H + 3, 9);
  const narrow = () => camera.aspect < 0.9;
  let spinA = 0;

  st.onFrame((t, dt, p) => {
    tl += dt;
    diag += ((diagOn ? 1 : 0) - diag) * (1 - Math.exp(-dt * 2.4));

    // Scroll phases
    const lift = span(p, 0.08, 0.2) * (1 - span(p, 0.72, 0.86));
    const slide = span(p, 0.16, 0.36) * (1 - span(p, 0.76, 0.92));
    const open = 1 - span(p, 0.12, 0.2);
    const eL = Math.max(lift, diag * 0.9 * open);
    const eS = Math.max(slide, diag * 0.7 * open);

    // Offsets along the axle and up
    calOff.position.x = eL * 0.6;
    padIn.g.position.set(eL * 0.0, 0.21 - eS * 0.4, 0);
    padOut.g.position.set(0, 0.37 + eS * 0.62, 0);
    hub.off.position.y = -eS * 0.72;
    lugs.off.position.y = eS * 1.2;
    rotor.off.position.y = eS * -0.02;
    calOff.position.y = eS * 0.08;
    guideMat.opacity = 0.14 + eS * 0.4;

    // Pad wear: thin and dark → new
    const newness = diag;
    for (const [pd, mat, wearAmt] of [
      [padIn, fricIn, 0.24],
      [padOut, fricOut, 0.42],
    ] as const) {
      const f = mix(wearAmt, 1, newness);
      pd.fric.scale.y = f;
      pd.fric.position.y = -0.045 * (1 - f); // wear eats the face, the block stays seated on the backing
      mat.color.copy(worn).lerp(fresh, newness);
    }
    // Wheel group spins with scroll, plus a slow idle turn
    spinA += dt * 0.35;
    const spinAng = p * 4 * Math.PI + spinA;
    hub.spin.rotation.y = spinAng;
    rotor.spin.rotation.y = spinAng;
    lugs.spin.rotation.y = spinAng;

    // The wheel slides onto the studs for the closing shot
    const wIn = span(p, 0.84, 0.97);
    wheel.visible = wIn > 0.001;
    wheel.position.y = 0.53 + (1 - wIn) * 2.6;

    // Scan: scroll-driven, or its own timed run after the toggle
    const runT = tl < SCAN_SECS + HOLD_SECS;
    const sp = span(p, 0.38, 0.62);
    const s = runT ? Math.min(1, tl / SCAN_SECS) : sp;
    const sy = mix(-1.15, 1.75, s);
    const moving = s > 0.002 && s < 0.998;
    const scanOn = moving ? Math.min(1, Math.min(s, 1 - s) * 14) : 0;
    scanU.uOn.value = scanOn;
    scanDisc.visible = scanOn > 0.01;
    scanDisc.position.y = sy;
    assembly.updateMatrixWorld(true);
    axisN.set(0, 1, 0).transformDirection(assembly.matrixWorld);
    v.setFromMatrixPosition(assembly.matrixWorld);
    scanU.uN.value.copy(axisN);
    scanU.uD.value = axisN.dot(v) + sy;

    // Camera: low 3/4 orbit → push in on the pads → settle for the closing shot
    const close = span(p, 0.58, 0.72) * (1 - span(p, 0.78, 0.92));
    const nw = narrow();
    const R = (nw ? 11.6 : 8.2) * mix(1, 0.68, close) * (1 + eL * 0.2 + wIn * 0.3);
    const th = 0.78 + Math.sin(t * 0.22) * 0.12 + p * 0.18 + st.look.x * 0.1;
    const ph = 0.2 + st.look.y * -0.05 + close * 0.05;
    target.set(mix(0.3, 0.1, close), mix(H + (nw ? 0.1 - 0.95 * (1 - span(p, 0, 0.3)) : 0.35), H + 0.6, close), 0);
    camPos.set(target.x + R * Math.cos(ph) * Math.cos(th), target.y + R * Math.sin(ph), target.z + R * Math.cos(ph) * Math.sin(th));
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 5));
    lookAt.lerp(target, 1 - Math.exp(-dt * 5));
    camera.lookAt(lookAt);
    // In the hero (absolutely positioned stage) on desktop, slide the scene right of the copy column.
    // The poster tool pins the stage with position: fixed, so it keeps a centered frame.
    if (!nw && getComputedStyle(host.parentElement!).position === 'absolute') camera.setViewOffset(host.clientWidth, host.clientHeight, -host.clientWidth * 0.17, 0, host.clientWidth, host.clientHeight);
    else camera.clearViewOffset();
    camera.updateMatrixWorld();

    // Tags: appear once the scan plane has passed their part, leave as the parts go back together
    const labelsOn = runT ? 1 : sp > 0.002 ? 1 - span(p, 0.8, 0.9) : 0;
    const w = host.clientWidth;
    const h = host.clientHeight;
    for (const tg of tags) {
      tg.a.getWorldPosition(v);
      const passed = axisN.dot(v) - scanU.uD.value <= 0 ? 1 : 0;
      v.project(camera);
      const ty = (-v.y * 0.5 + 0.5) * h;
      // Phones: the caption panel owns the bottom of the stage, so tags that would reach it step aside.
      const clear = nw && ty + (tg.el.classList.contains('down') ? 56 : 0) > h - 280 ? 0 : 1;
      tg.o += (passed * labelsOn * clear - tg.o) * (1 - Math.exp(-dt * 8));
      tg.el.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px,${ty.toFixed(1)}px,0)`;
      tg.el.style.opacity = tg.o.toFixed(2);
      if (tg.name === 'pads') {
        const state = diagOn ? 'new' : 'worn';
        if (tg.el.dataset.state !== state) {
          tg.el.dataset.state = state;
          const i = tg.el.querySelector('i');
          if (i) i.textContent = diagOn ? 'New' : 'Worn';
        }
      }
    }
  });

  return st.handle;
}
