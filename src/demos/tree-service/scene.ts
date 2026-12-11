/*
  Ringmark Tree Care: an oak trunk section, rendered like a product shot.
  Scroll (0 → 1 across the pinned hero): the full trunk → a chainsaw sweeps across the kerf → the cut disc lifts
  and stands up to face the camera → the 40 growth rings light up one by one, outward from the pith (one ring per
  year) → the disc settles as a clock face. The Healthy / Stressed switch ('demo:health') redraws the same
  wood: even rings and clean wood, or crowded recent rings and a dark decay patch.
  Bark is real displaced geometry (furrows, flakes, lichen in the vertex colours) plus a canvas bump map.
  The cut face is a ring shader patched into MeshStandardMaterial, so it is lit, bump-mapped and glows.
*/
import * as THREE_NS from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DemoCtx } from '../../scripts/demo-3d';
import { createStage, span } from '../shared/stage';
import { RINGS, ringRadii } from './rings';

const R = 1.4; // trunk radius
const LOG_H = 2.0;
const KERF = 0.03;
const DISC_H = 0.3;
const DISC_Y = LOG_H + KERF + DISC_H / 2; // disc centre while it sits on the log

// ---------- Small CPU noise for the bark ----------
const hash3 = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const sm = (t: number) => t * t * (3 - 2 * t);
const vn3 = (x: number, y: number, z: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  );
};
const fbm3 = (x: number, y: number, z: number) => vn3(x, y, z) * 0.55 + vn3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vn3(x * 4.3, y * 4.3, z * 4.3) * 0.15;
const ss = (a: number, b: number, x: number) => sm(Math.min(1, Math.max(0, (x - a) / (b - a))));

export default function mount(host: HTMLElement, ctx: DemoCtx) {
  const st = createStage(host, ctx, { fov: 30, exposure: 1.12, envIntensity: 0.42 });
  const { THREE, scene, camera } = st;
  void THREE_NS;

  // ---------- Bark ----------
  const bumpTex = (() => {
    const small = document.createElement('canvas');
    small.width = small.height = 64;
    const g = small.getContext('2d')!;
    const img = g.createImageData(64, 64);
    for (let i = 0; i < 64 * 64; i++) {
      const v = 90 + Math.random() * 150;
      img.data.set([v, v, v, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    const big = document.createElement('canvas');
    big.width = big.height = 256;
    const b = big.getContext('2d')!;
    b.imageSmoothingEnabled = true;
    b.drawImage(small, 0, 0, 256, 256);
    b.globalAlpha = 0.5;
    b.drawImage(small, 0, 0, 64, 64, 0, 0, 256, 256);
    const t = new THREE.CanvasTexture(big);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 4);
    return t;
  })();
  const barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, bumpMap: bumpTex, bumpScale: 1.6 });
  const base = new THREE.Color(0x3a2e26);
  const lichen = new THREE.Color(0xb7c4a3);

  function barkGeometry(y0: number, y1: number, rows: number, cols: number) {
    const g = new THREE.CylinderGeometry(R, R, y1 - y0, cols, rows, true);
    g.translate(0, (y0 + y1) / 2, 0);
    const pos = g.attributes.position as InstanceType<typeof THREE.BufferAttribute>;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ux = x / R, uz = z / R;
      const a = Math.atan2(uz, ux);
      // Oak-like bark: wandering, merging ridges of uneven width, broken by horizontal cracks.
      const w1 = fbm3(ux * 2.0 + 5, y * 0.7, uz * 2.0 + 9);
      const w2 = fbm3(ux * 4.5 + 1, y * 1.6, uz * 4.5 + 3);
      const s = Math.abs(Math.sin(a * (7 + 6 * w2) + (w1 - 0.5) * 11 + y * 0.9));
      const ridge = ss(0.12 + 0.2 * w2, 0.5 + 0.2 * w1, s);
      const n1 = fbm3(ux * 2.2, y * 1.2, uz * 2.2);
      const n2 = vn3(ux * 9, y * 5, uz * 9);
      const cr = 1 - ss(0, 0.04, Math.abs(fbm3(ux * 1.7 + 11, y * 5.5, uz * 1.7 + 2) - 0.5));
      const cr2 = 1 - ss(0, 0.05, Math.abs(fbm3(ux * 3.1 + 4, y * 8, uz * 3.1 + 8) - 0.5));
      const crack = Math.min(1, cr + cr2 * 0.7);
      const block = 0.35 + 0.9 * fbm3(ux * 5 + 2, y * 3, uz * 5 + 7); // each plate sits at its own height
      const d = 0.075 * ridge * block * (1 - 0.85 * crack) + 0.025 * n2 * (0.4 + ridge);
      pos.setXYZ(i, ux * (R + d), y, uz * (R + d));
      const light = (0.18 + 1.2 * ridge * (0.45 + 0.55 * block) * (0.7 + 0.5 * n1) + 0.2 * n2) * (1 - 0.7 * crack);
      c.copy(base).multiplyScalar(light);
      const patch = ss(0.62, 0.8, fbm3(ux * 1.6 + 20, y * 0.9, uz * 1.6 + 4)) * ridge;
      c.lerp(lichen, patch * 0.14);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    // The cylinder repeats its first column at the seam; share the normals so there is no visible line.
    const nrm = g.attributes.normal as InstanceType<typeof THREE.BufferAttribute>;
    for (let r = 0; r <= rows; r++) {
      const a = r * (cols + 1), b = a + cols;
      const nx = nrm.getX(a) + nrm.getX(b), ny = nrm.getY(a) + nrm.getY(b), nz = nrm.getZ(a) + nrm.getZ(b);
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm.setXYZ(a, nx / l, ny / l, nz / l);
      nrm.setXYZ(b, nx / l, ny / l, nz / l);
    }
    return g;
  }

  // ---------- Cut-face ring shader (patched into MeshStandardMaterial) ----------
  const radii = ringRadii(0);
  const uni = {
    uR: { value: radii.slice() },
    uFront: { value: -1 },
    uHi: { value: -10 },
    uStress: { value: 0 },
  };
  const faceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0 });
  faceMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uR[${RINGS + 1}];
        uniform float uFront; uniform float uHi; uniform float uStress;
        varying vec2 vP;
        float gH; vec3 gGlow; float gRough;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a*vn(p); p = p*2.03 + vec2(7.1,3.7); a *= .5; } return s; }
        void ring(vec2 P, out vec3 col) {
          vec2 p = P / ${R.toFixed(2)} - vec2(0.05, -0.035);
          float ang = atan(p.y, p.x);
          float rr = length(p);
          float wob = fbm(p * 2.4 + 3.1) - 0.5;
          float r = rr * (1.0 + 0.14 * wob + 0.018 * sin(ang*3.+1.2) + 0.012 * sin(ang*5.+.4));
          float k = ${(RINGS - 1).toFixed(1)}; float f = 1.0; bool wood = r < uR[${RINGS}];
          for (int i = 0; i < ${RINGS}; i++) { if (r >= uR[i] && r < uR[i+1]) { k = float(i); f = (r - uR[i]) / (uR[i+1] - uR[i]); } }
          float band = smoothstep(.42, .95, f);
          float edge = smoothstep(.88, 1., f) + (1. - smoothstep(0., .06, f)) * .35;
          float heart = 1. - smoothstep(20., 24., k + f + wob * 6.);
          vec3 early = mix(vec3(.82,.60,.32), vec3(.68,.44,.19), heart);
          vec3 late  = mix(vec3(.52,.31,.12), vec3(.36,.19,.07), heart);
          float rw = fwidth(r) / (uR[int(k) + 1] - uR[int(k)]); float soft = smoothstep(.3, .8, rw); band = mix(band, .4, soft); edge = mix(edge, .25, soft);
          col = mix(early, late, band * .9);
          col = mix(col, late * .5, edge * .75);
          float grain = vn(vec2(ang * 20., r * 70.));
          col *= .9 + .2 * grain;
          float ray = smoothstep(.7, 1., vn(vec2(ang * 58., rr * 4.)));
          col = mix(col, col * 1.2 + .03, ray * .4 * smoothstep(.1, .4, rr));
          gH = 0.009 * (band * .35 - edge * .9) * (1. - soft) + .0015 * grain;
          // radial checks (cracks), each with its own angle and length
          float cr = 0.;
          for (int i = 0; i < 5; i++) {
            float fi = float(i);
            float ca = 0.4 + fi * 1.27 + sin(fi * 2.3);
            float len = .35 + .45 * fract(sin(fi * 91.7) * 437.5);
            float da = abs(mod(ang - ca + 3.14159, 6.28318) - 3.14159);
            float w = .010 + .014 * rr + .02 * (vn(vec2(rr * 18., fi)) - .5) * rr;
            float m = (1. - smoothstep(0., max(w, .004), da)) * smoothstep(.06, .2, rr) * (1. - smoothstep(len - .12, len, rr));
            cr = max(cr, m);
          }
          col = mix(col, vec3(.08,.05,.03), cr * .9);
          gH -= cr * .02;
          // decay patch, stronger with uStress
          vec2 q = p - vec2(.36, .24);
          float pd = length(q) * (1. + .6 * (fbm(p * 5. + 1.7) - .5) * 2.);
          float pat = (1. - smoothstep(.07, .27, pd)) * uStress * step(.08, rr);
          float halo = smoothstep(.2, .3, pd) * (1. - smoothstep(.3, .42, pd)) * uStress;
          col = mix(col, vec3(.07,.05,.04), pat * .92);
          col = mix(col, vec3(.45,.50,.38), halo * .3);
          gH -= pat * .012;
          col *= 1. - .1 * uStress;
          float glow = 0.;
          if (wood) {
            float d = uFront - (k + .5);
            float g = exp(-abs(d) * 1.1) * 1.7 + step(0., d) * .3 * exp(-d * .05);
            g *= step(-.5, uFront);
            glow = g * 2.6 * (.1 + .5 * band + .9 * edge);
            glow += step(abs(k - uHi), .5) * (.35 + .8 * edge);
          } else {
            float t = clamp((r - uR[${RINGS}]) / (1. - uR[${RINGS}]), 0., 1.);
            col = mix(vec3(.72,.55,.38), vec3(.16,.10,.07), smoothstep(.5, 1., t));
            gH = -.004 * smoothstep(.0, .2, t);
          }
          gGlow = vec3(1., .6, .14) * glow;
          gRough = mix(.5, .88, band) + cr * .1;
          col = pow(col, vec3(2.2));
        }`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 c; ring(vP, c); diffuseColor.rgb = c; }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          float hx = dFdx(gH), hy = dFdy(gH);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 gr = sign(det) * (hx * r1 + hy * r2);
          normal = normalize(abs(det) * normal - gr);
        }`,
      );
  };
  const woodSide = new THREE.MeshStandardMaterial({ color: 0xc9a56a, roughness: 0.8 });

  // ---------- Groups ----------
  const world = new THREE.Group();
  scene.add(world);
  const rest = new THREE.Group(); // everything that sinks away at the end
  world.add(rest);

  // Ground pad, contact shadow and wood chips
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.0, 0.1, 96), new THREE.MeshStandardMaterial({ color: 0x1f1a17, roughness: 1 }));
  pad.position.y = -0.05;
  rest.add(pad);
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,0.75)');
    r.addColorStop(0.5, 'rgba(0,0,0,0.35)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.4, R * 3.4), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  rest.add(shadow);
  const CHIPS = 90;
  const chips = new THREE.InstancedMesh(new RoundedBoxGeometry(0.2, 0.025, 0.07, 2, 0.01), new THREE.MeshStandardMaterial({ roughness: 0.9 }), CHIPS);
  const o = new THREE.Object3D();
  const cc = new THREE.Color();
  for (let i = 0; i < CHIPS; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = R + 0.15 + Math.pow(Math.random(), 1.6) * 1.35;
    o.position.set(Math.cos(a) * rad, 0.015 + Math.random() * 0.03, Math.sin(a) * rad);
    o.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4);
    o.scale.setScalar(0.35 + Math.random() * 0.45);
    o.updateMatrix();
    chips.setMatrixAt(i, o.matrix);
    chips.setColorAt(i, cc.setHex([0xd7b27a, 0xc59a58, 0xe3c08a, 0x9a7440][i % 4]));
  }
  rest.add(chips);

  // The log: bark plus the freshly cut top face
  const logBark = new THREE.Mesh(barkGeometry(0, LOG_H, 160, 256), barkMat);
  rest.add(logBark);
  const logFace = new THREE.Mesh(new THREE.CircleGeometry(R, 128), faceMat);
  logFace.rotation.x = -Math.PI / 2;
  logFace.position.y = LOG_H;
  rest.add(logFace);

  // The disc: pivot at its centre so it can stand up and face the camera
  const discPivot = new THREE.Group();
  discPivot.position.y = DISC_Y;
  world.add(discPivot);
  const discSpin = new THREE.Group();
  discPivot.add(discSpin);
  const discBark = new THREE.Mesh(barkGeometry(LOG_H + KERF, LOG_H + KERF + DISC_H, 26, 256), barkMat);
  discBark.position.y = -DISC_Y;
  discSpin.add(discBark);
  const discFace = new THREE.Mesh(new THREE.CircleGeometry(R, 128), faceMat);
  discFace.rotation.x = -Math.PI / 2;
  discFace.position.y = DISC_H / 2;
  discSpin.add(discFace);
  const discBack = new THREE.Mesh(new THREE.CircleGeometry(R, 64), woodSide);
  discBack.rotation.x = Math.PI / 2;
  discBack.position.y = -DISC_H / 2;
  discSpin.add(discBack);

  // Clock-face finale: twelve ticks and one hand
  const ticks = new THREE.InstancedMesh(new RoundedBoxGeometry(0.05, 0.05, 0.2, 2, 0.015), new THREE.MeshStandardMaterial({ color: 0xe3a72f, roughness: 0.35, metalness: 0.6, emissive: 0xe3a72f, emissiveIntensity: 0.5 }), 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    o.position.set(Math.sin(a) * (R + 0.26), 0, Math.cos(a) * (R + 0.26));
    o.rotation.set(0, a, 0);
    o.scale.setScalar(i % 3 === 0 ? 1.5 : 1);
    o.updateMatrix();
    ticks.setMatrixAt(i, o.matrix);
  }
  discPivot.add(ticks);
  const handPivot = new THREE.Group();
  handPivot.position.y = DISC_H / 2 + 0.03;
  const hand = new THREE.Mesh(new RoundedBoxGeometry(0.045, 0.03, 1.05, 2, 0.012), new THREE.MeshStandardMaterial({ color: 0xe3a72f, roughness: 0.3, metalness: 0.7, emissive: 0xe3a72f, emissiveIntensity: 0.7 }));
  hand.position.z = 0.4;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24), hand.material);
  handPivot.add(hand, hub);
  discPivot.add(handPivot);
  ticks.scale.setScalar(0.001);
  handPivot.visible = false;

  // ---------- Chainsaw ----------
  const saw = new THREE.Group();
  world.add(saw);
  const BAR_L = 3.1;
  const BAR_W = 0.3;
  const steel = new THREE.MeshStandardMaterial({ color: 0x7c8387, roughness: 0.4, metalness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.6, metalness: 0.4 });
  const amberPaint = new THREE.MeshPhysicalMaterial({ color: 0xe3a72f, roughness: 0.38, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const stadium = (len: number, w: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, -w / 2);
    s.lineTo(-len + w / 2, -w / 2);
    s.absarc(-len + w / 2, 0, w / 2, -Math.PI / 2, -Math.PI * 1.5, true);
    s.lineTo(0, w / 2);
    s.lineTo(0, -w / 2);
    return s;
  };
  const barGeo = new THREE.ExtrudeGeometry(stadium(BAR_L, BAR_W), { depth: 0.04, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  barGeo.rotateX(-Math.PI / 2);
  barGeo.translate(0, -0.02, 0);
  saw.add(new THREE.Mesh(barGeo, steel));
  // Chain: a dark loop with instanced teeth riding it
  const CW = BAR_W + 0.04;
  const Ls = BAR_L - BAR_W;
  const arc = Math.PI * (CW / 2);
  const perim = 2 * Ls + 2 * arc;
  const chainAt = (s: number, out: InstanceType<typeof THREE.Vector3>, tan: InstanceType<typeof THREE.Vector3>) => {
    s = ((s % perim) + perim) % perim;
    const rad = CW / 2;
    if (s < Ls) (out.set(-s, 0, rad), tan.set(-1, 0, 0));
    else if (s < Ls + arc) {
      const a = (s - Ls) / rad;
      out.set(-Ls - Math.sin(a) * rad, 0, Math.cos(a) * rad);
      tan.set(-Math.cos(a), 0, -Math.sin(a));
    } else if (s < 2 * Ls + arc) (out.set(-Ls + (s - Ls - arc), 0, -rad), tan.set(1, 0, 0));
    else {
      const a = (s - 2 * Ls - arc) / rad;
      out.set(Math.sin(a) * rad, 0, -Math.cos(a) * rad);
      tan.set(Math.cos(a), 0, Math.sin(a));
    }
  };
  const loop: InstanceType<typeof THREE.Vector3>[] = [];
  const tv = new THREE.Vector3();
  for (let i = 0; i < 96; i++) {
    const v = new THREE.Vector3();
    chainAt((i / 96) * perim, v, tv);
    loop.push(v);
  }
  saw.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 160, 0.014, 6, true), dark));
  const TEETH = 64;
  const teeth = new THREE.InstancedMesh(new RoundedBoxGeometry(0.075, 0.07, 0.04, 1, 0.01), steel, TEETH);
  saw.add(teeth);
  const pv = new THREE.Vector3();
  const updateChain = (t: number) => {
    for (let i = 0; i < TEETH; i++) {
      chainAt((i / TEETH) * perim - t * 3.2, pv, tv);
      o.position.copy(pv);
      o.position.y = i % 2 ? 0.026 : -0.026;
      o.rotation.set(0, Math.atan2(-tv.z, tv.x), 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      teeth.setMatrixAt(i, o.matrix);
    }
    teeth.instanceMatrix.needsUpdate = true;
  };
  const housing = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.5, 0.62, 5, 0.1), amberPaint);
  housing.position.set(0.5, 0.12, 0);
  saw.add(housing);
  const cover = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.04, 0.5, 2, 0.015), dark);
  cover.position.set(0.28, 0.4, 0);
  saw.add(cover);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 12, 40, Math.PI), dark);
  handle.rotation.set(0, Math.PI / 2, 0);
  handle.position.set(0.55, 0.35, 0);
  saw.add(handle);
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.3, 0.45, 4, 0.08), dark);
  grip.position.set(1.15, 0.06, 0);
  saw.add(grip);
  saw.visible = false;

  // Sawdust spray at the cut
  const SD = 700;
  const sdGeo = new THREE.BufferGeometry();
  sdGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SD * 3), 3));
  sdGeo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: SD }, () => Math.random()), 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uTip: { value: new THREE.Vector3() }, uPx: { value: st.renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime, uAmt, uPx; uniform vec3 uTip; varying float vA;
      void main() {
        float life = fract(seed * 9.7 + uTime * (1.1 + seed * .8));
        float a = seed * 40.0;
        vec3 v = vec3(.4 + seed * 1.1, .3 + fract(seed * 5.1) * .5, (fract(seed * 3.3) - .5) * 1.2);
        vec3 p = uTip + v * life * .9 + vec3(0., -life * life * 1.5, 0.);
        vA = uAmt * (1. - life) * smoothstep(0., .08, life);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (5. + seed * 8.) * uPx * (8. / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .1, d) * vA; gl_FragColor = vec4(vec3(.86,.68,.42) * a, a); }`,
  });
  dustMat.blending = THREE.AdditiveBlending;
  const sawdust = new THREE.Points(sdGeo, dustMat);
  sawdust.frustumCulled = false;
  world.add(sawdust);

  // ---------- Atmosphere: drifting motes and soft light shafts ----------
  const MOTES = 900;
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
  mGeo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: MOTES }, () => Math.random()), 1));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: st.renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float uTime, uPx; varying float vA;
      void main() {
        float s2 = fract(seed * 13.7), s3 = fract(seed * 71.3);
        vec3 p = vec3((seed - .5) * 11., fract(s2 + uTime * (.012 + s3 * .02)) * 7. - .3, (s3 - .5) * 8.);
        p.x += sin(uTime * .2 + seed * 30.) * .3;
        vA = .15 + .6 * smoothstep(.5, 1., sin(uTime * (.5 + s2) + seed * 50.) * .5 + .5);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (3. + s3 * 6.) * uPx * (8. / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA * .5; gl_FragColor = vec4(vec3(1., .78, .4) * a, a); }`,
  });
  const motes = new THREE.Points(mGeo, moteMat);
  motes.frustumCulled = false;
  scene.add(motes);
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime;
      void main() {
        float a = smoothstep(0., .5, vUv.x) * smoothstep(1., .5, vUv.x) * smoothstep(0., .2, vUv.y) * smoothstep(1., .45, vUv.y);
        a *= .1 + .035 * sin(uTime * .4 + vUv.y * 4.);
        gl_FragColor = vec4(vec3(1., .72, .34) * a, a);
      }`,
  });
  for (const [x, z, ry, w] of [
    [-3.2, -2.6, 0.5, 1.6],
    [-1.4, -3.4, 0.3, 1.0],
    [0.8, -3.8, 0.1, 1.9],
  ]) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, 10), shaftMat);
    sh.position.set(x, 3.2, z);
    sh.rotation.set(0, ry, 0.42);
    scene.add(sh);
  }

  // ---------- Lights ----------
  const key = new THREE.DirectionalLight(0xffc27a, 2.3);
  key.position.set(-4, 5, 4.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xb7c4a3, 2.2);
  rim.position.set(4.5, 3.5, -4.5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xe3a72f, 0.5);
  fill.position.set(3, 1, 5);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xb7c4a3, 0x2a2421, 0.35));

  // ---------- Health switch ----------
  let stressTarget = 0;
  const setHealth = (m: string) => (stressTarget = m === 'stressed' ? 1 : 0);
  setHealth(document.documentElement.dataset.health ?? 'healthy');
  addEventListener('demo:health', (e) => setHealth((e as CustomEvent<string>).detail));

  // ---------- Hover on a ring (desktop) ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  let lastChip = -1;
  const chip = (n: number) => {
    if (n === lastChip) return;
    lastChip = n;
    dispatchEvent(new CustomEvent('demo:ring', { detail: n }));
  };

  // ---------- Frame ----------
  const tanH = Math.tan((30 * Math.PI) / 360);
  const fit = (hw: number, hh: number) => Math.max(hw / (tanH * Math.min(2, camera.aspect)), hh / tanH);
  const rad = Math.PI / 180;
  type K = { ty: number; tz: number; el: number; az: number; d: number };
  const lerpK = (a: K, b: K, t: number): K => ({ ty: a.ty + (b.ty - a.ty) * t, tz: a.tz + (b.tz - a.tz) * t, el: a.el + (b.el - a.el) * t, az: a.az + (b.az - a.az) * t, d: a.d + (b.d - a.d) * t });
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let ang = 0.4;
  let stress = 0;
  let sawT = 0;

  st.onFrame((t, dt, p) => {
    // Stress eases in and out; the ring radii are re-laid each frame while it moves.
    if (Math.abs(stressTarget - stress) > 0.001) {
      stress += (stressTarget - stress) * (1 - Math.exp(-dt * 3.2));
      const r = ringRadii(stress);
      for (let i = 0; i <= RINGS; i++) uni.uR.value[i] = r[i];
      uni.uStress.value = stress;
    }

    // Phases
    const sweep = span(p, 0.1, 0.3);
    const lift = span(p, 0.28, 0.5);
    const stand = span(p, 0.4, 0.66);
    const fin = span(p, 0.84, 1);
    const front = -1 + (RINGS + 3) * span(p, 0.55, 0.9);
    uni.uFront.value = p < 0.5 ? -1 : front;

    ang += dt * 0.1 * (1 - span(p, 0.02, 0.1));
    world.rotation.y = ang * 0 + st.look.x * 0.1;
    world.rotation.x = st.look.y * 0.05;
    rest.rotation.y = ang;
    discSpin.rotation.y = ang;

    // Disc
    discPivot.position.y = DISC_Y + (3.5 - DISC_Y) * span(p, 0.28, 0.54);
    discPivot.position.z = 0.95 * span(p, 0.34, 0.6);
    discPivot.rotation.x = stand * 82 * rad;
    ticks.scale.setScalar(Math.max(0.001, fin));
    handPivot.visible = fin > 0.02;
    handPivot.scale.setScalar(Math.max(0.001, fin));
    handPivot.rotation.y = t * 0.25 + p * 3;
    rest.position.y = -fin * 2.6;
    rest.position.z = -fin * 0.6;

    // Saw: slides in, sweeps across the kerf, slides out
    const inA = span(p, 0.05, 0.12);
    const outA = span(p, 0.3, 0.37);
    saw.visible = p > 0.045 && p < 0.375;
    if (saw.visible) {
      sawT += dt;
      const z = 1.45 - 2.9 * sweep;
      const chord = Math.sqrt(Math.max(0.0, R * R - z * z));
      const reach = (BAR_L - 0.05) - chord; // housing sits this far from the centre so the tip passes the far edge
      const x = reach + 0.1 + (1 - inA) * 5 + outA * 5.5;
      saw.position.set(x, LOG_H + KERF / 2, z);
      saw.rotation.y = -z * 0.06;
      updateChain(sawT);
      const entry = Math.sqrt(Math.max(0.0, R * R - z * z));
      dustMat.uniforms.uTip.value.set(entry, LOG_H + 0.05, z);
      dustMat.uniforms.uAmt.value = Math.min(1, sweep * 40) * (1 - outA) * (inA > 0.9 ? 1 : 0);
    } else dustMat.uniforms.uAmt.value = 0;
    dustMat.uniforms.uTime.value = t;
    moteMat.uniforms.uTime.value = t;
    shaftMat.uniforms.uTime.value = t;

    // Ring hover (desktop, once the disc faces us) else the glowing front drives the year chip
    let hover = -10;
    if (!ctx.touch && p > 0.62 && p < 0.96) {
      const rc = host.getBoundingClientRect();
      ndc.set(((((ctx.pointer.x + 1) / 2) * innerWidth - rc.left) / rc.width) * 2 - 1, -(((((ctx.pointer.y + 1) / 2) * innerHeight - rc.top) / rc.height) * 2 - 1));
      ray.setFromCamera(ndc, camera);
      const h = ray.intersectObject(discFace)[0];
      if (h) {
        hit.copy(h.point);
        discFace.worldToLocal(hit);
        const rr = Math.hypot(hit.x / R - 0.05, hit.y / R + 0.035);
        for (let k = 0; k < RINGS; k++) if (rr >= uni.uR.value[k] && rr < uni.uR.value[k + 1]) hover = k;
      }
    }
    uni.uHi.value = hover;
    chip(hover >= 0 ? hover + 1 : p > 0.55 && p < 0.97 ? Math.min(RINGS, Math.max(1, Math.round(front) + 1)) : 0);

    // Camera path: hero view from above → low on the saw → the lifting disc → face on
    const nar = camera.aspect < 0.9;
    const k0: K = { ty: 1.75, tz: 0, el: 58, az: 0, d: fit(1.95, 2.15) * 1.16 };
    const k1: K = { ty: 2.25, tz: 0, el: 24, az: -34, d: fit(2.5, 1.5) * 1.05 };
    const k2: K = { ty: 3.0, tz: 0.4, el: 30, az: -8, d: fit(2.1, 2.5) * 1.05 };
    const k3: K = { ty: 3.5, tz: 0.95, el: 6, az: 0, d: fit(2.0, 2.0) };
    let k = lerpK(k0, k1, span(p, 0.05, 0.26));
    k = lerpK(k, k2, span(p, 0.28, 0.5));
    k = lerpK(k, k3, span(p, 0.5, 0.78));
    k.d *= 1 - 0.03 * fin;
    const ce = Math.cos(k.el * rad);
    camPos.set(Math.sin(k.az * rad) * ce * k.d, k.ty + Math.sin(k.el * rad) * k.d, k.tz + Math.cos(k.az * rad) * ce * k.d);
    camLook.set(0, k.ty, k.tz);
    // Wide screens: shift the whole picture right so the copy has the left side
    if (!nar && camera.aspect > 1.1) {
      const sh = 0.02 * 2 * k.d * tanH * camera.aspect * 0.5 * (1 - 0.35 * span(p, 0.1, 0.9));
      const rx = Math.cos(k.az * rad), rz = -Math.sin(k.az * rad);
      camPos.x -= rx * sh;
      camPos.z -= rz * sh;
      camLook.x -= rx * sh;
      camLook.z -= rz * sh;
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  });

  return st.handle;
}
