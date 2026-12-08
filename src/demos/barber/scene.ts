/*
  Lake & Lather Barber Co.: a chrome-and-glass barber pole with a straight razor and a comb, lit like a product shot.
  Scroll (0 → 1 across the pinned hero): the pole stands in the studio → its glass and chrome cap lift away and
  the striped core spins free → they settle back as the camera slides to the razor → it opens, a chrome glint
  sweeps along the blade, it closes → pull back to the full set.
  The barber switch (window event 'demo:barber') changes the stripe speed, its direction and the rim light.
*/
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';

const BG = 0x4e1a20;
const GOLD = 0xc9a35b;
const BONE = 0xebd9c6;
const CHROME = 0xc9ced6;

// Per barber: stripe phase speed (negative runs the other way) and rim light colour.
const BARBERS: Record<string, { speed: number; rim: number }> = {
  theo: { speed: 0.16, rim: 0xf2e2cc },
  rosa: { speed: 0.55, rim: 0xe8b765 },
  abe: { speed: -0.34, rim: 0xb9c6dd },
};

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 28, exposure: 1.1, background: BG });
  const { THREE, scene, camera, renderer } = st;

  // ---------- Studio environment: a dark leather bar with warm lamps and long strip lights ----------
  {
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(30, 14, 30), new THREE.MeshBasicMaterial({ color: 0x3a1b1e, side: THREE.BackSide }));
    room.position.y = 6;
    env.add(room);
    const lamp = (x: number, y: number, z: number, r: number, k: number, c = 0xffc57a) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }));
      m.position.set(x, y, z);
      env.add(m);
    };
    const strip = (x: number, y: number, z: number, w: number, h: number, d: number, k: number, c = 0xfff1de) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }));
      m.position.set(x, y, z);
      env.add(m);
    };
    lamp(-7, 9, 4, 0.9, 14);
    lamp(6, 10, -2, 0.9, 12);
    lamp(2, 8, 10, 0.7, 9);
    lamp(-9, 5, -6, 0.6, 7);
    strip(-11, 5, 2, 0.4, 9, 2.2, 6, 0xe4ecff); // tall softbox left: long vertical glints on the glass and chrome
    strip(11, 5, 0, 0.4, 9, 2.6, 5, 0xdfe8fa);
    strip(0, 13.4, 0, 8, 0.3, 3, 4, 0xf4f6ff); // overhead
    strip(0, 4, 13, 14, 6, 0.3, 2.6, 0xf1ece4); // front fill card: gives flat chrome something bright to reflect
    strip(0, 1, -13, 14, 3, 0.3, 2.2, 0xd9b784); // back wall glow
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.03).texture;
    scene.environmentIntensity = 1;
    pm.dispose();
  }

  // ---------- Backdrop: flat oxblood that matches the page, with a warm pool of light behind the set ----------
  {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#4e1a20';
    g.fillRect(0, 0, 512, 512);
    const r = g.createRadialGradient(256, 250, 0, 256, 250, 270);
    r.addColorStop(0, 'rgba(201,163,91,0.26)');
    r.addColorStop(0.5, 'rgba(201,163,91,0.08)');
    r.addColorStop(1, 'rgba(201,163,91,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
  }

  // ---------- Materials ----------
  const chrome = new THREE.MeshPhysicalMaterial({ color: CHROME, metalness: 1, roughness: 0.1 });
  const bladeMat = new THREE.MeshPhysicalMaterial({ color: 0xf0f4fa, metalness: 0.88, roughness: 0.16, envMapIntensity: 2.6, anisotropy: 0.8, clearcoat: 0.2, clearcoatRoughness: 0.05 });
  const gold = new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.24, clearcoat: 0.3, clearcoatRoughness: 0.2 });
  // Clear glass: nearly transparent body with env reflections; the fresnel shell below adds the rim and streaks.
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.03,
    transparent: true,
    opacity: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glassRim = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        float f = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.4);
        // Two vertical specular streaks, like softboxes reflected in the tube.
        float s1 = smoothstep(0.045, 0.0, abs(n.x + 0.52)) * smoothstep(0.0, 0.3, n.z);
        float s2 = smoothstep(0.03, 0.0, abs(n.x - 0.7)) * smoothstep(0.0, 0.3, n.z) * 0.6;
        float a = f * 0.55 + s1 * 0.9 + s2;
        gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const horn = new THREE.MeshPhysicalMaterial({ color: 0x120a09, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6 });
  const boneMat = new THREE.MeshPhysicalMaterial({ color: BONE, roughness: 0.34, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const leather = new THREE.MeshPhysicalMaterial({ color: 0x2b0e12, roughness: 0.55, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.35 });

  // ---------- Soft contact shadows ----------
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,0.7)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const mkShadow = (size: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    return m;
  };

  // ---------- Pad: dark leather disc with a gold inlay ----------
  const PAD_Y = 0.14;
  {
    const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(2.9, 0), new THREE.Vector2(2.94, 0.03), new THREE.Vector2(2.96, 0.1), new THREE.Vector2(2.9, 0.14), new THREE.Vector2(0, 0.14)];
    const pad = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), leather);
    scene.add(pad);
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.018, 8, 160), gold);
    inlay.rotation.x = Math.PI / 2;
    inlay.position.y = PAD_Y;
    scene.add(inlay);
  }
  const shPole = mkShadow(3.4);
  shPole.position.y = PAD_Y + 0.004;
  const shRazor = mkShadow(3);
  const shComb = mkShadow(2.6);

  // ---------- Pole ----------
  const pole = new THREE.Group();
  pole.position.y = PAD_Y;
  scene.add(pole);

  const lathe = (pts: [number, number][], m: InstanceType<typeof THREE.Material>, seg = 96) =>
    new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), m);

  // Base: bevelled gold plinth with a chrome collar.
  pole.add(
    lathe(
      [[0, 0], [0.98, 0], [1.02, 0.03], [1.04, 0.1], [1.0, 0.16], [0.9, 0.2], [0.86, 0.34], [0.8, 0.44], [0.78, 0.5], [0, 0.5]],
      gold,
    ),
  );
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 14, 96), chrome);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.52;
  pole.add(collar);

  const TUBE_Y0 = 0.82; // bottom of the glass and the core
  const TUBE_H = 2.0;
  const TUBE_Y1 = TUBE_Y0 + TUBE_H;

  // Bottom cap: chrome flare with a gold ring.
  const bottomCap = new THREE.Group();
  pole.add(bottomCap);
  bottomCap.add(
    lathe([[0, 0.5], [0.7, 0.5], [0.66, 0.56], [0.58, 0.64], [0.54, 0.72], [0.56, 0.78], [0.54, TUBE_Y0], [0, TUBE_Y0]], chrome),
  );
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.585, 0.028, 12, 96), gold);
  ringB.rotation.x = Math.PI / 2;
  ringB.position.y = 0.7;
  bottomCap.add(ringB);

  // Core: the striped cylinder. Helical bands scroll along it; the shader does its own soft lighting.
  const core = new THREE.Group();
  pole.add(core);
  const coreUniforms = {
    uPhase: { value: 0 },
    uA: { value: new THREE.Color(0x5a1820) }, // oxblood band, lifted a touch so it reads against the bone and chrome
    uB: { value: new THREE.Color(BONE) },
    uC: { value: new THREE.Color(0x8d99ad) },
    uKey: { value: new THREE.Vector3(0.5, 0.45, 0.75).normalize() },
    uRim: { value: new THREE.Color(0xf2e2cc) },
  };
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vV = normalize(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uPhase; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uKey; uniform vec3 uRim;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        // Two turns around, one band cycle per 1.35 units up: a 45 degree helix.
        float u = fract(vUv.x * 2.0 + vUv.y * ${(TUBE_H / 1.35).toFixed(3)} - uPhase);
        float w = 0.012;
        float a = smoothstep(0.0, w, u) * (1.0 - smoothstep(0.3333 - w, 0.3333, u));
        float b = smoothstep(0.3333, 0.3333 + w, u) * (1.0 - smoothstep(0.6666 - w, 0.6666, u));
        float c = 1.0 - a - b;
        vec3 base = uA * a + uB * b + uC * c;
        vec3 n = normalize(vN);
        float lam = 0.5 + 0.5 * dot(n, uKey);
        float fres = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0);
        vec3 h = normalize(uKey + normalize(vV));
        float spec = pow(max(dot(n, h), 0.0), 60.0);
        // Chrome bands pick up a brighter, tighter highlight than the painted ones.
        vec3 col = base * (0.35 + 0.8 * lam) + uRim * fres * 0.45 + vec3(spec) * (0.25 + 0.9 * c);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, TUBE_H, 96, 1, false), coreMat);
  coreMesh.position.y = TUBE_Y0 + TUBE_H / 2;
  core.add(coreMesh);
  for (const y of [TUBE_Y0 + 0.01, TUBE_Y1 - 0.01]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.014, 8, 96), gold);
    r.rotation.x = Math.PI / 2;
    r.position.y = y;
    core.add(r);
  }
  // A thin chrome spindle through the core so the separated view shows structure.
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, TUBE_H + 0.4, 16), chrome);
  spindle.position.y = TUBE_Y0 + TUBE_H / 2;
  core.add(spindle);

  // Glass: a real tube with a wall (outer and inner surface), open at both ends.
  const glassG = new THREE.Group();
  pole.add(glassG);
  const tube = lathe(
    [[0.47, TUBE_Y0], [0.5, TUBE_Y0 + 0.01], [0.5, TUBE_Y1 - 0.01], [0.47, TUBE_Y1], [0.46, TUBE_Y1 - 0.02], [0.46, TUBE_Y0 + 0.02], [0.47, TUBE_Y0]],
    glass,
    128,
  );
  glassG.add(tube);
  glassG.add(new THREE.Mesh(tube.geometry, glassRim));

  // Top cap: chrome shoulder and dome, a gold ring and a gold ball finial.
  const topCap = new THREE.Group();
  pole.add(topCap);
  topCap.add(
    lathe(
      [[0, TUBE_Y1 - 0.02], [0.54, TUBE_Y1 - 0.02], [0.57, TUBE_Y1 + 0.04], [0.55, TUBE_Y1 + 0.12], [0.5, TUBE_Y1 + 0.2], [0.4, TUBE_Y1 + 0.3], [0.26, TUBE_Y1 + 0.38], [0.12, TUBE_Y1 + 0.42], [0.1, TUBE_Y1 + 0.46], [0, TUBE_Y1 + 0.47]],
      chrome,
    ),
  );
  const ringT = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.028, 12, 96), gold);
  ringT.rotation.x = Math.PI / 2;
  ringT.position.y = TUBE_Y1 + 0.06;
  topCap.add(ringT);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 40, 28), gold);
  ball.position.y = TUBE_Y1 + 0.58;
  topCap.add(ball);

  // ---------- Razor ----------
  const razor = new THREE.Group(); // position and tilt
  scene.add(razor);
  const razorSpin = new THREE.Group(); // turns about the long axis
  razor.add(razorSpin);
  const razorInner = new THREE.Group(); // keeps the whole razor centred as it opens
  razorSpin.add(razorInner);

  const bladeLen = 1.75;
  // Blade outline in the XY plane, pivot at the origin, edge down: tang, straight spine, rounded toe, belly.
  const bs = new THREE.Shape();
  bs.moveTo(-0.16, -0.035);
  bs.lineTo(-0.16, 0.05);
  bs.lineTo(-0.02, 0.07);
  bs.lineTo(0.22, 0.1);
  bs.lineTo(bladeLen - 0.2, 0.1);
  bs.bezierCurveTo(bladeLen - 0.02, 0.1, bladeLen + 0.1, 0.06, bladeLen + 0.08, 0.0);
  bs.bezierCurveTo(bladeLen + 0.06, -0.05, bladeLen - 0.02, -0.085, bladeLen - 0.2, -0.095);
  bs.lineTo(0.3, -0.09);
  bs.lineTo(0.1, -0.065);
  bs.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bs, { depth: 0.006, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 24 });
  bladeGeo.translate(0, 0, -0.003);
  const bladeGroup = new THREE.Group(); // rotates about the pivot
  razorInner.add(bladeGroup);
  bladeGroup.add(new THREE.Mesh(bladeGeo, bladeMat));
  // Polished hollow-ground panel on both faces, so the flat of the blade has a stepped, ground look.
  const ground = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.08, envMapIntensity: 3 }));
  ground.scale.set(0.9, 0.5, 1.9);
  ground.position.set(0.06, 0.006, 0);
  bladeGroup.add(ground);
  // Thick spine along the top, and a bright ground edge strip along the bottom for the hollow-ground look.
  const spine = new THREE.Mesh(new RoundedBoxGeometry(bladeLen - 0.1, 0.034, 0.05, 3, 0.014), bladeMat);
  spine.position.set(0.2 + (bladeLen - 0.1) / 2 - 0.02, 0.078, 0);
  bladeGroup.add(spine);
  const edge = new THREE.Mesh(new RoundedBoxGeometry(bladeLen - 0.28, 0.01, 0.012, 2, 0.004), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05 }));
  edge.position.set(0.25 + (bladeLen - 0.28) / 2, -0.083, 0);
  bladeGroup.add(edge);
  // Glint: a star-shaped flare that rides along the cutting edge while the razor opens.
  const flareTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.15, 'rgba(255,246,230,0.7)');
    r.addColorStop(1, 'rgba(255,240,220,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(0, 62, 128, 4);
    g.fillRect(62, 0, 4, 128);
    return new THREE.CanvasTexture(c);
  })();
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
  flare.position.set(0.4, -0.085, 0.04);
  bladeGroup.add(flare);

  // Handle scales: two tapered horn plates with chrome liners and gold end caps.
  const hl = 1.7;
  const hs = new THREE.Shape();
  hs.moveTo(0.1, -0.075);
  hs.lineTo(-hl + 0.1, -0.06);
  hs.quadraticCurveTo(-hl, -0.05, -hl, 0);
  hs.quadraticCurveTo(-hl, 0.07, -hl + 0.12, 0.085);
  hs.lineTo(0.1, 0.095);
  hs.quadraticCurveTo(0.17, 0.09, 0.17, 0.01);
  hs.quadraticCurveTo(0.17, -0.065, 0.1, -0.075);
  const scaleGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.012, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 24 });
  for (const z of [0.045, -0.045 - 0.012]) {
    const m = new THREE.Mesh(scaleGeo, horn);
    m.scale.y = 0.85;
    m.position.z = z;
    razorInner.add(m);
  }
  const liner = new THREE.Mesh(new RoundedBoxGeometry(hl - 0.15, 0.02, 0.07, 2, 0.006), chrome);
  liner.position.set(-(hl - 0.15) / 2 - 0.02, 0.0, 0);
  razorInner.add(liner);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 20), gold);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(-hl + 0.1, 0, 0);
  razorInner.add(tail);
  // Pivot pin and washers.
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.19, 24), gold);
  pin.rotation.x = Math.PI / 2;
  razorInner.add(pin);
  for (const z of [0.1, -0.1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 28), gold);
    w.rotation.x = Math.PI / 2;
    w.position.z = z;
    razorInner.add(w);
  }
  // Rest-stop block the closed blade sits against.
  razorInner.userData.len = hl + bladeLen;

  // ---------- Comb ----------
  const comb = new THREE.Group();
  scene.add(comb);
  comb.scale.setScalar(1.35);
  {
    const L = 1.5;
    const spineH = 0.26;
    const toothH = 0.36;
    const n = 40;
    const pitch = L / n;
    const tw = pitch * 0.62;
    const s = new THREE.Shape();
    s.moveTo(-L / 2, 0);
    s.lineTo(-L / 2, spineH);
    s.quadraticCurveTo(-L / 2, spineH + 0.05, -L / 2 + 0.05, spineH + 0.05);
    s.lineTo(L / 2 - 0.05, spineH + 0.05);
    s.quadraticCurveTo(L / 2, spineH + 0.05, L / 2, spineH);
    s.lineTo(L / 2, 0);
    for (let i = n - 1; i >= 0; i--) {
      const x1 = -L / 2 + (i + 0.5) * pitch + tw / 2;
      const x0 = x1 - tw;
      s.lineTo(x1, 0);
      s.lineTo(x1, -toothH + 0.01);
      s.lineTo(x1 - tw / 2, -toothH);
      s.lineTo(x0, -toothH + 0.01);
      s.lineTo(x0, 0);
    }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0.12, -0.012);
    comb.add(new THREE.Mesh(geo, boneMat));
    // A gold inlay line along the spine.
    const inlay = new THREE.Mesh(new RoundedBoxGeometry(L - 0.2, 0.012, 0.034, 2, 0.004), gold);
    inlay.position.set(0, 0.12 + spineH * 0.62, 0);
    comb.add(inlay);
  }

  // ---------- Lights ----------
  const key = new THREE.DirectionalLight(0xffd9a0, 2.4);
  key.position.set(4, 7, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xf2e2cc, 2.6);
  rim.position.set(-5, 4, -5);
  scene.add(rim);
  const glint = new THREE.PointLight(0xfff1de, 0, 14, 1.4);
  scene.add(glint);
  scene.add(new THREE.HemisphereLight(0xe9cdb0, 0x2a0d11, 0.3));

  // ---------- Barber switch ----------
  let speedT = BARBERS.theo.speed;
  let speed = speedT;
  const rimT = new THREE.Color(BARBERS.theo.rim);
  const setBarber = (b: string) => {
    const o = BARBERS[b] ?? BARBERS.theo;
    speedT = o.speed;
    rimT.set(o.rim);
  };
  setBarber(document.documentElement.dataset.barber ?? 'theo');
  addEventListener('demo:barber', (e) => setBarber((e as CustomEvent<string>).detail));

  // ---------- Hover: the pole spins its stripes faster ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hover = 0;
  const hovering = () => {
    if (ctx.touch) return false;
    const r = host.getBoundingClientRect();
    const px = ((ctx.pointer.x + 1) / 2) * innerWidth;
    const py = ((ctx.pointer.y + 1) / 2) * innerHeight;
    if (px < r.left || px > r.right || py < r.top || py > r.bottom) return false;
    ndc.set(((px - r.left) / r.width) * 2 - 1, -(((py - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects([coreMesh, tube], false).length > 0;
  };

  // ---------- Frame ----------
  const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
  // Distance at which a w x h box (plus margin) fits the current aspect.
  const fit = (w: number, h: number) => Math.max(h / (2 * tanHalf), w / (2 * tanHalf * camera.aspect)) * 1.08;
  const heroC = new THREE.Vector3();
  const tmpC = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const camGoal = new THREE.Vector3();
  let az = 0.25;
  let phase = 0;
  let dist = fit(5.2, 4.4);
  const cur = new THREE.Vector3(0, 2, 0);
  const RAZ = new THREE.Vector3(1.9, 1.6, 0.4);
  const COMB = new THREE.Vector3(-1.9, 1.1, 0.4);

  st.onFrame((t, dt, p) => {
    const narrow = camera.aspect < 0.9;
    const sepUp = span(p, 0.08, 0.3);
    const sepDown = span(p, 0.56, 0.74);
    const sep = sepUp * (1 - sepDown);
    const focus = span(p, 0.5, 0.66) * (1 - span(p, 0.88, 0.98));
    const rest = 0.42 * (1 - span(p, 0.46, 0.58)) + 0.42 * span(p, 0.9, 1);
    const open = Math.max(rest, span(p, 0.64, 0.76) * (1 - span(p, 0.8, 0.9)));

    // Pole parts come apart.
    glassG.position.y = sep * 2.15;
    topCap.position.y = sep * 2.95;
    topCap.rotation.y = sep * 0.9;
    bottomCap.position.y = sep * -0.0;
    core.position.y = sep * 0.06;

    // Stripes: speed eased so a barber switch glides; faster when apart or hovered.
    speed += (speedT - speed) * (1 - Math.exp(-dt * 3));
    hover += ((hovering() ? 1 : 0) - hover) * (1 - Math.exp(-dt * 6));
    phase += dt * speed * (1 + sep * 2.6 + hover * 1.6);
    coreUniforms.uPhase.value = phase;
    rim.color.lerp(rimT, 1 - Math.exp(-dt * 4));
    coreUniforms.uRim.value.copy(rim.color);
    ringT.material = gold;

    // Razor: turns about its long axis when closed, faces the camera as it opens.
    const tilt = narrow ? Math.PI / 2 - 0.22 : 0.32;
    razor.scale.setScalar(1.3);
    razor.position.set(RAZ.x, RAZ.y + Math.sin(t * 0.9) * 0.05, RAZ.z);
    razor.rotation.set(0, 0, 0.55 + (tilt - 0.55) * focus);
    razorSpin.rotation.x = (0.7 + Math.sin(t * 0.6) * 0.55) * (1 - focus);
    razorSpin.rotation.y = -0.35 * (1 - focus) + st.look.x * 0.15;
    bladeGroup.rotation.z = Math.PI * (1 - open);
    razorInner.position.x = 0.72 * (1 - open);
    shRazor.position.set(RAZ.x, PAD_Y + 0.003, RAZ.z);
    shRazor.scale.setScalar(0.85 + open * 0.5);
    (shRazor.material as InstanceType<typeof THREE.MeshBasicMaterial>).opacity = 0.65;

    // Comb turns slowly on its own.
    comb.position.set(COMB.x, COMB.y + Math.sin(t * 0.8 + 1) * 0.05, COMB.z);
    comb.rotation.set(0.15, 0.7 + Math.sin(t * 0.5) * 0.8, -0.3);
    shComb.position.set(COMB.x, PAD_Y + 0.003, COMB.z);

    // Glint: a warm point light travels along the blade while it opens, and the chrome env swings.
    const fs = span(p, 0.64, 0.8);
    flare.position.x = 0.35 + fs * (bladeLen - 0.7);
    flare.scale.setScalar(Math.sin(fs * Math.PI) * 0.75 * (open > 0.3 ? 1 : 0));
    const sweep = span(p, 0.62, 0.9);
    glint.position.set(RAZ.x - 2.2 + sweep * 4.4, RAZ.y + 1.2, 2.2);
    glint.intensity = Math.sin(sweep * Math.PI) * 60 * focus;
    scene.environmentRotation.y = 0.5 + p * 2.4 + st.look.x * 0.25 + t * 0.03;
    scene.backgroundRotation.y = 0;

    // Camera: centre and distance blend between the hero set, the exploded pole, the razor and the final set.
    heroC.set(0.1, 1.7, 0);
    let c = heroC;
    let d = fit(narrow ? 6.2 : 6.4, 5.4);
    const dSep = fit(narrow ? 6.2 : 6.6, 6.7);
    const dRaz = fit(Math.abs(Math.cos(tilt)) * 4.1 + 1, Math.sin(tilt) * 4.1 + 1.2);
    tmpC.set(0, 3.0, 0);
    c = heroC.clone().lerp(tmpC, sep);
    d += (dSep - d) * sep;
    if (narrow) tmpC.set(RAZ.x * 0.5, RAZ.y + 0.1, RAZ.z * 0.5);
    else tmpC.set(RAZ.x, RAZ.y, RAZ.z);
    c.lerp(tmpC, focus);
    d += ((narrow ? fit(5.2, 5.6) : dRaz) - d) * focus;
    // The last frames pull in a touch for the closing shot.
    const fin = span(p, 0.9, 1);
    d *= 1 - fin * 0.06;
    cur.lerp(c, 1 - Math.exp(-dt * 5));
    dist += (d - dist) * (1 - Math.exp(-dt * 5));

    az += (0.3 - focus * 0.25 + st.look.x * 0.11 - az) * (1 - Math.exp(-dt * 4));
    const el = 0.2 - st.look.y * 0.06 + sep * 0.04;
    camGoal.set(cur.x + Math.sin(az) * Math.cos(el) * dist, cur.y + Math.sin(el) * dist, cur.z + Math.cos(az) * Math.cos(el) * dist);
    camera.position.copy(camGoal);
    lookAt.copy(cur);
    camera.lookAt(lookAt);

    // Shadows follow the parts that float.
    shPole.position.x = 0;
    (shComb.material as InstanceType<typeof THREE.MeshBasicMaterial>).opacity = 0.55;
  });

  return st.handle;
}
