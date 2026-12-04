import * as THREE from 'three';

export function mountExampleObject(host: HTMLElement, kind: string, stage: HTMLElement): () => void {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0);
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 24);
  camera.position.set(0, .15, 5.8);
  const model = new THREE.Group();
  scene.add(model, new THREE.HemisphereLight(0xffe9bc, 0x405c69, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 3.1);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fd1db, 1.7);
  fill.position.set(3, -1, -3);
  scene.add(fill);

  const material = (color: number, metalness = .25, roughness = .38) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const mesh = (geometry: THREE.BufferGeometry, surface: THREE.Material, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geometry, surface);
    part.position.set(x, y, z);
    model.add(part);
    return part;
  };

  if (kind === 'mechanic') {
    const rubber = material(0x182f38, 0, .8);
    const amber = material(0xf3b748, .1, .32);
    const screen = new THREE.MeshStandardMaterial({ color: 0x174c56, emissive: 0x083b44, emissiveIntensity: .7, roughness: .28 });
    mesh(new THREE.BoxGeometry(1.37, 1.9, .37), rubber);
    mesh(new THREE.BoxGeometry(1.22, 1.72, .12), amber, 0, 0, .22);
    mesh(new THREE.BoxGeometry(1, .89, .055), rubber, 0, .27, .30);
    mesh(new THREE.BoxGeometry(.90, .78, .055), screen, 0, .27, .33);
    const pulse = [new THREE.Vector3(-.39,.21,.365),new THREE.Vector3(-.23,.21,.365),new THREE.Vector3(-.14,.38,.365),new THREE.Vector3(.01,.07,.365),new THREE.Vector3(.15,.33,.365),new THREE.Vector3(.24,.21,.365),new THREE.Vector3(.39,.21,.365)];
    const signal = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pulse), new THREE.LineBasicMaterial({ color: 0xa3f2cf }));
    model.add(signal);
    for (const x of [-.28, 0, .28]) {
      const button = mesh(new THREE.CylinderGeometry(.08,.08,.05,16), rubber, x, -.48, .31);
      button.rotation.x = Math.PI / 2;
    }
    const lead = new THREE.CatmullRomCurve3([new THREE.Vector3(0,.92,0),new THREE.Vector3(.09,1.15,0),new THREE.Vector3(.37,1.22,-.1),new THREE.Vector3(.57,1.13,-.16)]);
    mesh(new THREE.TubeGeometry(lead, 16, .05, 8, false), rubber);
    model.position.y = -.06;
  } else {
    const brass = material(0xcd9d54, .74, .26);
    const green = material(0x326753, .46, .36);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-.72,.82,0),new THREE.Vector3(-.72,.08,0),new THREE.Vector3(-.53,-.42,0),new THREE.Vector3(-.06,-.53,0),new THREE.Vector3(.39,-.38,0),new THREE.Vector3(.55,.02,0),new THREE.Vector3(.72,.16,-.04)]);
    mesh(new THREE.TubeGeometry(curve, 32,.18,14,false), brass);
    mesh(new THREE.CylinderGeometry(.27,.27,.24,6), brass,-.72,.7,0);
    const collar = mesh(new THREE.CylinderGeometry(.25,.25,.24,6), brass, .66,.15,-.04);
    collar.rotation.z = Math.PI / 2.9;
    const wheel = mesh(new THREE.TorusGeometry(.32,.044,10,28), green, -.46,.2,.23);
    wheel.rotation.x = -.18;
    for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
      const spoke = mesh(new THREE.BoxGeometry(.62,.045,.045), green,-.46,.2,.23);
      spoke.rotation.z = angle;
    }
    mesh(new THREE.SphereGeometry(.095,14,10), brass,-.46,.2,.25);
  }

  let frame = 0;
  let visible = false;
  let previous = 0;
  const draw = (now: number) => {
    if (!visible || document.hidden) {
      frame = 0;
      return;
    }
    const delta = Math.min((now - (previous || now)) / 1000, .05);
    previous = now;
    const view = Number(stage.dataset.view);
    const progress = Number(stage.dataset.progress ?? 0);
    const tilt = parseFloat(stage.style.getPropertyValue('--tilt-y')) || 0;
    const target = (kind === 'mechanic' ? -.62 : -.35) + view * .56 + progress * 1.05 + tilt * .045;
    model.rotation.y = THREE.MathUtils.damp(model.rotation.y, target, 5, delta);
    model.rotation.x = THREE.MathUtils.damp(model.rotation.x, .12 - progress * .38, 5, delta);
    model.rotation.z = Math.sin(now / 1450) * .055 + (kind === 'mechanic' ? -.12 : .14);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  };
  const start = () => {
    if (visible && !document.hidden && !frame) {
      previous = 0;
      frame = requestAnimationFrame(draw);
    }
  };
  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  });
  resize.observe(host);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  observer.observe(host);
  document.addEventListener('visibilitychange', start);

  return () => {
    visible = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    resize.disconnect();
    document.removeEventListener('visibilitychange', start);
    scene.traverse((item) => {
      if (item instanceof THREE.Mesh || item instanceof THREE.Line) {
        item.geometry.dispose();
        item.material.dispose();
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
}
