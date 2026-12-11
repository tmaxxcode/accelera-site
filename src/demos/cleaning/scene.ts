/*
  Clearwater Home Care: a kitchen counter slice, rendered like a product shot, with soap bubbles floating over it.
  Scroll (0 → 1 across the pinned hero): dull, smudged counter and tile → the bubbles gather into a stream →
  a bright streak wipes left to right (a light sweeps with it) and the surface goes clean and glossy → the
  bubbles scatter again. Bubbles pop when the cursor touches them (or on tap), with droplets and a sparkle.
  The page's "Before / After" slider sends window event 'demo:wipe' (0..1, or null) and overrides the scroll until the next scroll.
*/
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const BG = 0xf1f9fa;

const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.0, background: BG });
  const { THREE, scene, camera, renderer } = st;
  // Neutral tone mapping leaves the near-white page colour untouched, so bubbles read clear against it (ACES greys it).
  renderer.toneMapping = THREE.NeutralToneMapping;
  type V3 = InstanceType<typeof THREE.Vector3>;

  // ---------- A bright room for the reflections: window panes, a ceiling strip, a citrus softbox ----------
  {
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(26, 12, 26), new THREE.MeshBasicMaterial({ color: 0xcfe4e6, side: THREE.BackSide })));
    const glow = (c: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
    const pane = glow(0xffffff, 10);
    for (const z of [-7, -2.3, 2.4, 7]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6), pane);
      w.position.set(-12.9, 0.5, z);
      w.rotation.y = Math.PI / 2;
      room.add(w);
    }
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(12, 2), glow(0xffffff, 7));
    strip.position.set(0, 5.9, 0);
    strip.rotation.x = Math.PI / 2;
    room.add(strip);
    const warm = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), glow(0xe9c34a, 2.6));
    warm.position.set(12.9, 1, 3);
    warm.rotation.y = -Math.PI / 2;
    room.add(warm);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), glow(0xf1f9fa, 2.2));
    fill.position.set(0, 0.5, 12.9);
    fill.rotation.y = Math.PI;
    room.add(fill);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(room, 0.02).texture;
    scene.environmentIntensity = 0.95;
    pm.dispose();
  }

  const mobile = innerWidth < 700;
  const world = new THREE.Group();
  scene.add(world);
  const set = new THREE.Group(); // counter + wall + props (tilts with the pointer)
  world.add(set);

  const W = 3.8;
  const D = 1.5;
  const TOP = 1.08; // counter surface height
  const WALL_H = 1.55;

  // ---------- Procedural textures ----------
  const stoneTex = (() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#e9f1f1';
    g.fillRect(0, 0, 1024, 512);
    const r = rng(7);
    g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      g.strokeStyle = `rgba(95,145,150,${0.1 + r() * 0.18})`;
      g.lineWidth = 1 + r() * 3.5;
      g.beginPath();
      let x = r() * 1024;
      let y = r() * 512;
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += 60 + r() * 120;
        y += (r() - 0.5) * 140;
        g.quadraticCurveTo(x - 50, y + (r() - 0.5) * 80, x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(90,130,134,${r() * 0.12})`;
      g.fillRect(r() * 1024, r() * 512, 1.5, 1.5);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();

  const grimeTex = (() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 512);
    const r = rng(21);
    // wide soft smears
    for (let i = 0; i < 46; i++) {
      g.save();
      g.translate(r() * 1024, r() * 512);
      g.rotate((r() - 0.5) * 1.2);
      g.scale(1 + r() * 3.2, 1);
      const rad = 22 + r() * 46;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
      const a = 0.22 + r() * 0.4;
      gr.addColorStop(0, `rgba(255,255,255,${a})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, rad, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // fingerprints
    for (let i = 0; i < 16; i++) {
      g.save();
      g.translate(r() * 1024, r() * 512);
      g.rotate(r() * 6.28);
      g.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.35})`;
      g.lineWidth = 1.6;
      for (let k = 1; k < 7; k++) {
        g.beginPath();
        g.ellipse(0, 0, 3 + k * 2.4, 5 + k * 3.2, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }
    // water rings
    for (let i = 0; i < 6; i++) {
      const x = r() * 1024;
      const y = r() * 512;
      const rad = 26 + r() * 30;
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.1})`;
        g.lineWidth = 2 + k * 3;
        g.beginPath();
        g.arc(x, y, rad + k * 1.5, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // crumbs
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`;
      g.beginPath();
      g.arc(r() * 1024, r() * 512, 0.8 + r() * 2.2, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(g.canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();

  const softTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    r.addColorStop(0, 'rgba(13,46,51,0.5)');
    r.addColorStop(1, 'rgba(13,46,51,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const blob = (w: number, d: number, x: number, y: number, z: number, a = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: softTex, transparent: true, depthWrite: false, opacity: a }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    return m;
  };

  // ---------- Materials ----------
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x0a555c, roughness: 0.32, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const lacquerLight = new THREE.MeshPhysicalMaterial({ color: 0x0d646b, roughness: 0.3, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.1 });
  const toe = new THREE.MeshStandardMaterial({ color: 0x0a3f44, roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8e2e3, roughness: 0.18, metalness: 1 });
  const stone = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: stoneTex, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 });
  const plinth = new THREE.MeshPhysicalMaterial({ color: 0xe4f1f2, roughness: 0.5, clearcoat: 0.3 });
  const grout = new THREE.MeshStandardMaterial({ color: 0xaac8ca, roughness: 0.9 });
  const tileMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fcfc, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const lemon = new THREE.MeshPhysicalMaterial({ color: 0xe9c34a, roughness: 0.42, clearcoat: 0.3 });
  const frosted = new THREE.MeshPhysicalMaterial({ color: 0xcbeaea, transmission: 0.6, roughness: 0.25, thickness: 0.35, ior: 1.4, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const liquid = new THREE.MeshPhysicalMaterial({ color: 0x3cc4c8, roughness: 0.12, clearcoat: 1 });
  const lit = new THREE.MeshStandardMaterial({ color: 0x0f6c73, emissive: 0x4fe0e6, emissiveIntensity: 1.8, roughness: 0.4 });

  // ---------- Counter, cabinet, plinth ----------
  const pad = new THREE.Mesh(new RoundedBoxGeometry(W + 0.8, 0.09, D + 0.9, 4, 0.04), plinth);
  pad.position.y = 0.045;
  set.add(pad);
  set.add(blob(W * 2, D * 2.6, 0, 0.002, 0.05, 0.9));

  const cab = new THREE.Mesh(new RoundedBoxGeometry(W - 0.12, 0.8, D - 0.14, 4, 0.03), lacquer);
  cab.position.y = 0.18 + 0.4 - 0.01;
  set.add(cab);
  const kick = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.12, D - 0.4), toe);
  kick.position.y = 0.15;
  set.add(kick);
  const doorW = (W - 0.12 - 0.2) / 3;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * (doorW + 0.04);
    const door = new THREE.Mesh(new RoundedBoxGeometry(doorW, 0.66, 0.04, 3, 0.012), lacquerLight);
    door.position.set(x, 0.58, (D - 0.14) / 2 + 0.012);
    set.add(door);
    const pull = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.2, 4, 12), chrome);
    pull.position.set(x + (i === 1 ? 0 : i === 0 ? doorW * 0.36 : -doorW * 0.36), 0.78, (D - 0.14) / 2 + 0.06);
    set.add(pull);
  }
  const top = new THREE.Mesh(new RoundedBoxGeometry(W, 0.12, D, 5, 0.03), stone);
  top.position.y = TOP - 0.06;
  set.add(top);

  // ---------- Tile wall (instanced subway tile, brick bond) ----------
  const wallZ = -D / 2 - 0.04;
  const backer = new THREE.Mesh(new THREE.BoxGeometry(W, WALL_H, 0.04), grout);
  backer.position.set(0, TOP + WALL_H / 2, wallZ);
  set.add(backer);
  {
    const tw = 0.38;
    const th = 0.19;
    const rows = Math.round(WALL_H / th);
    const geo = new RoundedBoxGeometry(1, th - 0.012, 0.03, 2, 0.008);
    const mats: InstanceType<typeof THREE.Matrix4>[] = [];
    const o = new THREE.Object3D();
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (tw / 2);
      for (let c = -1; c <= Math.ceil(W / tw); c++) {
        const x0 = -W / 2 + off + c * tw;
        const l = Math.max(x0 + 0.006, -W / 2 + 0.006);
        const rr = Math.min(x0 + tw - 0.006, W / 2 - 0.006);
        if (rr - l < 0.06) continue;
        o.position.set((l + rr) / 2, TOP + th / 2 + r * th + 0.004, wallZ + 0.03);
        o.scale.set(rr - l, 1, 1);
        o.updateMatrix();
        mats.push(o.matrix.clone());
      }
    }
    const tiles = new THREE.InstancedMesh(geo, tileMat, mats.length);
    mats.forEach((m, i) => tiles.setMatrixAt(i, m));
    set.add(tiles);
  }

  // ---------- Props: soap bottle (frosted glass, pump) and a bowl of lemons ----------
  const bottle = new THREE.Group();
  {
    const prof = [
      [0.0, 0.0], [0.2, 0.0], [0.235, 0.03], [0.245, 0.12], [0.245, 0.46], [0.225, 0.58], [0.14, 0.66], [0.08, 0.7], [0.078, 0.78],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), frosted);
    bottle.add(body);
    const lp = [[0, 0.02], [0.205, 0.02], [0.225, 0.06], [0.228, 0.36], [0, 0.36]].map(([x, y]) => new THREE.Vector2(x, y));
    bottle.add(new THREE.Mesh(new THREE.LatheGeometry(lp, 48), liquid));
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 40), chrome);
    collar.position.y = 0.8;
    bottle.add(collar);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 16), ceramic);
    stem.position.y = 0.9;
    bottle.add(stem);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.06, 0.08, 3, 0.025), ceramic);
    head.position.set(0.05, 0.99, 0);
    bottle.add(head);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.07, 12), ceramic);
    spout.rotation.z = Math.PI / 2;
    spout.position.set(0.17, 0.985, 0);
    bottle.add(spout);
  }
  bottle.position.set(W / 2 - 0.62, TOP, -0.28);
  bottle.rotation.y = -0.5;
  set.add(bottle);
  set.add(blob(0.8, 0.8, W / 2 - 0.58, TOP + 0.002, -0.24, 0.8));

  const bowl = new THREE.Group();
  {
    const prof = [[0, 0], [0.15, 0], [0.19, 0.02], [0.3, 0.12], [0.325, 0.17], [0.305, 0.175], [0.28, 0.12], [0.17, 0.05], [0, 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
    const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), ceramic);
    (m.material as InstanceType<typeof THREE.MeshPhysicalMaterial>).side = THREE.DoubleSide;
    bowl.add(m);
    const geo = new THREE.SphereGeometry(0.1, 32, 20);
    [[-0.09, 0.15, 0.03, 0.3], [0.09, 0.14, -0.03, -0.6], [0.0, 0.14, 0.12, 1.6]].forEach(([x, y, z, ry], i) => {
      const l = new THREE.Mesh(geo, lemon);
      l.scale.set(1.15, 0.88, 0.95);
      l.position.set(x, y + (i === 2 ? 0.0 : 0.03), z);
      l.rotation.y = ry;
      bowl.add(l);
    });
  }
  bowl.position.set(-W / 2 + 0.7, TOP, 0.12);
  set.add(bowl);
  set.add(blob(0.9, 0.9, -W / 2 + 0.7, TOP + 0.002, 0.15, 0.7));

  // ---------- Grime overlays (counter + wall), wiped by a moving edge ----------
  const wipe = {
    uMap: { value: grimeTex },
    uWipeX: { value: -W },
    uOn: { value: 0 },
    uDirt: { value: new THREE.Color(0x8d7d63) },
    uFilm: { value: 0.2 },
    uAmt: { value: 0.85 },
    uOff: { value: new THREE.Vector2(0, 0) },
    uTile: { value: new THREE.Vector2(1, 1) },
  };
  const grimeMat = (off: [number, number], tile: [number, number]) => {
    const u = { ...wipe, uOff: { value: new THREE.Vector2(...off) }, uTile: { value: new THREE.Vector2(...tile) } };
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: u,
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying float vX;
        void main() { vUv = uv; vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uWipeX; uniform float uOn; uniform vec3 uDirt;
        uniform float uFilm; uniform float uAmt; uniform vec2 uOff; uniform vec2 uTile;
        varying vec2 vUv; varying float vX;
        void main() {
          float dirty = smoothstep(uWipeX - 0.04, uWipeX + 0.04, vX);
          float g = texture2D(uMap, vUv * uTile + uOff).r;
          float a = (uFilm + g * uAmt) * dirty;
          float e = exp(-pow((vX - uWipeX) / 0.09, 2.0)) * uOn;
          vec3 col = mix(uDirt * (0.75 + 0.5 * g), vec3(1.0), e);
          gl_FragColor = vec4(col, clamp(max(a, e * 0.55), 0.0, 1.0));
        }`,
    });
  };
  const counterGrime = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, D - 0.04), grimeMat([0, 0], [1, 1]));
  counterGrime.rotation.x = -Math.PI / 2;
  counterGrime.position.y = TOP + 0.002;
  counterGrime.renderOrder = 2;
  set.add(counterGrime);
  const wallGrime = new THREE.Mesh(new THREE.PlaneGeometry(W, WALL_H), grimeMat([0.3, 0.2], [1, 0.8]));
  wallGrime.position.set(0, TOP + WALL_H / 2 + 0.004, wallZ + 0.0465);
  wallGrime.renderOrder = 2;
  set.add(wallGrime);
  const grimeUniforms = [(counterGrime.material as InstanceType<typeof THREE.ShaderMaterial>).uniforms, (wallGrime.material as InstanceType<typeof THREE.ShaderMaterial>).uniforms];

  // Comparator handle: a thin lit rail on the wall, a ceramic knob and a ring
  const handle = new THREE.Group();
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.014, WALL_H, 0.014), lit);
  rail.position.y = TOP + WALL_H / 2;
  handle.add(rail);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.105, 40, 24), ceramic);
  knob.position.y = TOP + 0.8;
  handle.add(knob);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.009, 12, 64), lit);
  ring.position.y = TOP + 0.8;
  handle.add(ring);
  handle.position.z = wallZ + 0.07;
  set.add(handle);

  // ---------- Lights ----------
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(3, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd878, 1.8);
  rim.position.set(-4, 3, -5);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xeaf8f9, 0x9fc9cc, 0.5));
  const sweep = new THREE.PointLight(0xffffff, 0, 4.5, 2);
  set.add(sweep);

  // ---------- Bubbles ----------
  const N = mobile ? 16 : 38;
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 1,
    thickness: 0.05,
    roughness: 0,
    metalness: 0,
    ior: 1.33,
    iridescence: 1,
    iridescenceIOR: 1.3,
    iridescenceThicknessRange: [200, 600],
    clearcoat: 1,
    clearcoatRoughness: 0,
    attenuationColor: new THREE.Color(0x7fd6d8),
    attenuationDistance: 0.7,
    envMapIntensity: 2.0,
    specularIntensity: 1,
  });
  const bGeo = new THREE.SphereGeometry(1, 48, 32);
  const YMIN = TOP + 0.25;
  const YH = 2.7;
  interface Bubble {
    m: InstanceType<typeof THREE.Mesh>;
    r: number; hx: number; hz: number; y0: number; vy: number; ph: number; ax: number; fx: number;
    ox: number; oy: number; state: number; t: number; grow: number;
  }
  const bubbles: Bubble[] = [];
  const reset = (b: Bubble, t: number, fresh: boolean) => {
    b.r = (mobile ? 0.12 : 0.09) + Math.pow(Math.random(), 1.8) * (mobile ? 0.26 : 0.24);
    b.hx = (mobile ? -2.2 : -1.5) + Math.random() * (mobile ? 4.8 : 4.3);
    b.hz = -0.3 + Math.random() * 1.9;
    b.vy = 0.06 + Math.random() * 0.1;
    b.ph = Math.random() * 6.28;
    b.ax = 0.15 + Math.random() * 0.25;
    b.fx = 0.25 + Math.random() * 0.4;
    b.y0 = fresh ? YMIN + Math.random() * YH - t * b.vy : YMIN - t * b.vy;
    b.ox = b.oy = 0;
    b.state = 0;
    b.grow = fresh ? 1 : 0;
    b.m.visible = true;
  };
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(bGeo, bubbleMat);
    world.add(m);
    const b = { m, t: 0 } as Bubble;
    reset(b, 0, true);
    bubbles.push(b);
  }

  // ---------- Pop particles: droplets and sparkles ----------
  const mkPoints = (count: number, frag: string, color: number) => {
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const alpha = new Float32Array(count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 600 }, uColor: { value: new THREE.Color(color) } },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aAlpha; uniform float uScale; varying float vA;
        void main() { vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; varying float vA; void main() { vec2 q = gl_PointCoord - 0.5; ${frag} }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    world.add(pts);
    return { pts, pos, size, alpha, vel: new Float32Array(count * 3), life: new Float32Array(count), max: new Float32Array(count), base: new Float32Array(count), count, next: 0 };
  };
  const drops = mkPoints(
    mobile ? 120 : 220,
    `float d = length(q); float a = smoothstep(0.5, 0.18, d) * vA; gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.35, 0.0, d) * 0.7), a);`,
    0x2aa6ae,
  );
  const sparks = mkPoints(
    mobile ? 30 : 60,
    `float s = max(0.0, 1.0 - abs(q.x) * 12.0) * max(0.0, 1.0 - abs(q.y) * 2.2) + max(0.0, 1.0 - abs(q.y) * 12.0) * max(0.0, 1.0 - abs(q.x) * 2.2); float c = smoothstep(0.2, 0.0, length(q)); gl_FragColor = vec4(mix(uColor, vec3(1.0), c), clamp(s + c, 0.0, 1.0) * vA);`,
    0xe3a900,
  );
  const emit = (P: ReturnType<typeof mkPoints>, p: V3, speed: number, sz: number, life: number) => {
    const i = P.next++ % P.count;
    const a = Math.random() * 6.283;
    const u = Math.random() * 2 - 1;
    const s = Math.sqrt(1 - u * u);
    const k = speed * (0.5 + Math.random());
    P.pos.set([p.x, p.y, p.z], i * 3);
    P.vel.set([Math.cos(a) * s * k, u * k, Math.sin(a) * s * k], i * 3);
    P.life[i] = P.max[i] = life * (0.7 + Math.random() * 0.5);
    P.base[i] = sz * (0.7 + Math.random() * 0.6);
  };
  const tickPoints = (P: ReturnType<typeof mkPoints>, dt: number, g: number) => {
    const d = Math.exp(-dt * 2);
    for (let i = 0; i < P.count; i++) {
      if (P.life[i] <= 0) {
        P.alpha[i] = 0;
        continue;
      }
      P.life[i] -= dt;
      P.vel[i * 3 + 1] -= g * dt;
      for (let k = 0; k < 3; k++) {
        P.vel[i * 3 + k] *= d;
        P.pos[i * 3 + k] += P.vel[i * 3 + k] * dt;
      }
      const f = Math.max(0, P.life[i] / P.max[i]);
      P.alpha[i] = Math.min(1, f * 1.6);
      P.size[i] = P.base[i] * (0.5 + 0.5 * f);
    }
    for (const n of ['position', 'aSize', 'aAlpha'] as const) (P.pts.geometry.getAttribute(n) as InstanceType<typeof THREE.BufferAttribute>).needsUpdate = true;
  };

  // ---------- Pointer: hover pops, a tap pops ----------
  const ptr = { x: 0, y: 0, has: false };
  let tap: { x: number; y: number } | null = null;
  const toNdc = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) };
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const n = toNdc(e);
    ptr.x = n.x;
    ptr.y = n.y;
    ptr.has = true;
  };
  const onDown = (e: PointerEvent) => (tap = toNdc(e));
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });

  // ---------- Slider override ----------
  let manual: number | null = null;
  let manualAt = 0;
  const onWipe = (e: Event) => {
    manual = (e as CustomEvent<number | null>).detail;
    manualAt = ctx.progress();
  };
  addEventListener('demo:wipe', onWipe);

  // ---------- Frame ----------
  const camLook = new THREE.Vector3();
  const wp = new THREE.Vector3();
  const nd = new THREE.Vector3();
  let wipeCur = 0;
  let manualOn = false;
  st.onFrame((t, dt, p) => {
    const aspect = camera.aspect;
    const ox = mobile ? 0 : Math.min(1.1, Math.max(0, (aspect - 1.3) * 2.5));
    world.position.x = ox;
    const fitW = mobile ? 4.7 : 5.4 + ox * 2;
    const dist = Math.max(mobile ? 6.5 : 7.6, fitW / (0.536 * aspect));
    const gather = span(p, 0.1, 0.34) * (1 - span(p, 0.78, 0.95));
    const dolly = 1 - 0.03 * span(p, 0.3, 0.55) + 0.04 * span(p, 0.85, 1);

    // Scroll or slider → wipe progress
    const raw = ctx.progress();
    if (manual !== null && Math.abs(raw - manualAt) > 0.004) manual = null;
    manualOn = manual !== null;
    const wipeT = manual !== null ? manual : span(p, 0.16, 0.8);
    wipeCur += (wipeT - wipeCur) * (1 - Math.exp(-dt * (manualOn ? 9 : 14)));
    const wx = -W / 2 - 0.12 + wipeCur * (W + 0.24);
    const on = Math.sin(Math.min(1, Math.max(0, wipeCur)) * Math.PI) > 0.02 ? 1 : 0;
    const onS = Math.min(1, Math.sin(Math.min(1, Math.max(0, wipeCur)) * Math.PI) * 6);
    for (const u of grimeUniforms) {
      u.uWipeX.value = wx;
      u.uOn.value = onS * on;
    }
    handle.position.x = wx;
    handle.visible = wipeCur > 0.005 && wipeCur < 0.995;
    ring.rotation.x = t * 0.8;
    sweep.position.set(wx, TOP + 0.75, 0.9);
    sweep.intensity = onS * 7;

    // Set tilt (±6°) and a slow lateral camera drift
    set.rotation.y = -0.34 + st.look.x * 0.105 + p * 0.1;
    set.rotation.x = st.look.y * 0.05;
    camera.position.set(Math.sin(t * 0.17) * 0.45 + st.look.x * 0.2, 2.6 + st.look.y * 0.2 + 0.2 * span(p, 0.85, 1), dist * dolly);
    camLook.set(0, 1.45, 0);
    camera.lookAt(camLook);
    camera.updateMatrixWorld();

    // Bubbles
    const tanH = Math.tan((camera.fov * Math.PI) / 360);
    const tapNow = tap;
    tap = null;
    for (let i = 0; i < N; i++) {
      const b = bubbles[i];
      b.t += dt;
      if (b.state === 2) {
        if (b.t > 0.7) reset(b, t, false);
        else continue;
      }
      if (b.state === 1) {
        // burst: swell and vanish
        b.grow += dt * 9;
        b.m.scale.setScalar(b.r * b.grow);
        if (b.grow > 1.35) {
          b.m.visible = false;
          b.state = 2;
          b.t = 0;
        }
        continue;
      }
      b.grow = Math.min(1, b.grow + dt * 1.2);
      const y = YMIN + ((((b.y0 + t * b.vy - YMIN) % YH) + YH) % YH);
      const fx = b.hx + Math.sin(t * b.fx + b.ph) * b.ax + b.ox;
      const fz = b.hz + Math.cos(t * b.fx * 0.8 + b.ph) * b.ax * 0.7;
      // stream: a ribbon of bubbles drifting across above the counter
      const s = (((i / N + t * 0.045) % 1) + 1) % 1;
      const sx = -2.1 + s * 4.3;
      const sy = TOP + 0.3 + (i % 4) * 0.09 + Math.sin(s * 9 + i) * 0.1 + 0.08 * Math.sin(t + i);
      const sz = 1.0 + ((i * 7) % 5) * 0.07;
      const g = gather * 0.9;
      b.m.position.set(fx + (sx - fx) * g, y + b.oy + (sy - y) * g, fz + (sz - fz) * g);
      const w = b.r * b.grow * (1 - gather * 0.4);
      b.m.scale.set(w * (1 + 0.06 * Math.sin(t * 2.1 + b.ph)), w * (1 + 0.06 * Math.sin(t * 1.7 + b.ph + 1)), w * (1 + 0.06 * Math.cos(t * 2.6 + b.ph)));
      b.ox *= Math.exp(-dt * 1.6);
      b.oy *= Math.exp(-dt * 1.6);

      // pointer
      nd.copy(b.m.position).applyMatrix4(world.matrixWorld).project(camera);
      const pr = (b.r * 1.05) / ((camera.position.distanceTo(wp.copy(b.m.position).applyMatrix4(world.matrixWorld))) * tanH);
      const test = (q: { x: number; y: number }, k: number) => Math.hypot((nd.x - q.x) * aspect, nd.y - q.y) < pr * k;
      let pop = false;
      if (ptr.has) {
        if (test(ptr, 1.0)) pop = true;
        else if (test(ptr, 3.2)) {
          b.ox += (nd.x - ptr.x) * dt * 6;
          b.oy += (nd.y - ptr.y) * dt * 6;
        }
      }
      if (tapNow && test(tapNow, 1.7)) pop = true;
      if (pop && b.grow > 0.6) {
        b.state = 1;
        b.grow = 1;
        const clean = b.m.position.x - set.position.x < wx;
        const n = mobile ? 14 : 20;
        for (let k = 0; k < n; k++) emit(drops, b.m.position, 0.4 + b.r * 5, 0.02 + b.r * 0.06, 0.8);
        const sp = clean ? 8 : 3;
        for (let k = 0; k < sp; k++) emit(sparks, b.m.position, k === 0 ? 0.0 : 0.5 + b.r * 2, k === 0 ? 0.32 + b.r : 0.12, 0.55);
      }
    }
    tickPoints(drops, dt, 1.6);
    tickPoints(sparks, dt, -0.2);
    const sc = renderer.domElement.height / (2 * tanH);
    (drops.pts.material as InstanceType<typeof THREE.ShaderMaterial>).uniforms.uScale.value = sc;
    (sparks.pts.material as InstanceType<typeof THREE.ShaderMaterial>).uniforms.uScale.value = sc;
  });

  const base = st.handle;
  return {
    setActive: base.setActive,
    dispose() {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerdown', onDown);
      removeEventListener('demo:wipe', onWipe);
      base.dispose?.();
    },
  };
}
