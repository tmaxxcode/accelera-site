import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const steel = (color: number, metalness = .25, roughness = .32) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

function part(group: THREE.Group, geometry: THREE.BufferGeometry, metal: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, metal);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function block(group: THREE.Group, sizes: [number, number, number], metal: THREE.Material, x = 0, y = 0, z = 0) {
  const [w,h,d] = sizes;
  const radius = Math.min(w,h,d) * .09;
  const outline = new THREE.Shape();
  outline.moveTo(-w/2+radius,-h/2);
  outline.lineTo(w/2-radius,-h/2);
  outline.quadraticCurveTo(w/2,-h/2,w/2,-h/2+radius);
  outline.lineTo(w/2,h/2-radius);
  outline.quadraticCurveTo(w/2,h/2,w/2-radius,h/2);
  outline.lineTo(-w/2+radius,h/2);
  outline.quadraticCurveTo(-w/2,h/2,-w/2,h/2-radius);
  outline.lineTo(-w/2,-h/2+radius);
  outline.quadraticCurveTo(-w/2,-h/2,-w/2+radius,-h/2);
  const geometry = new THREE.ExtrudeGeometry(outline,{ depth:d, bevelEnabled:true, bevelSize:radius*.55, bevelThickness:radius*.55, bevelSegments:2, curveSegments:4 });
  geometry.translate(0,0,-d/2);
  return part(group,geometry,metal,x,y,z);
}

function tube(group: THREE.Group, points: number[][], radius: number, metal: THREE.Material) {
  const path = new THREE.CatmullRomCurve3(points.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
  return part(group,new THREE.TubeGeometry(path,36,radius,16,false),metal);
}

function makeTruck(root: THREE.Group) {
  const truck = new THREE.Group(), scanner = new THREE.Group();
  root.add(truck,scanner);
  const lime = steel(0xa8d831,.38,.24), dark = steel(0x132126,.14,.6);
  const glass = steel(0x213741,.58,.19), chrome = steel(0x9eafac,.73,.27);
  const lamp = new THREE.MeshStandardMaterial({ color:0xecf5d9, emissive:0xd6ffa1, emissiveIntensity:.85 });
  const tail = new THREE.MeshStandardMaterial({ color:0xff493e, emissive:0xbf1613, emissiveIntensity:.55 });

  block(truck,[3.72,.22,1.33],dark,0,-.12);
  block(truck,[3.56,.58,1.49],lime,0,.25);
  block(truck,[2.05,.99,1.52],lime,-.67,.86);
  block(truck,[1.02,.57,1.28],glass,.9,.86);
  block(truck,[1.1,.13,1.33],lime,.84,1.19);
  block(truck,[.68,.21,1.44],lime,1.5,.54);
  block(truck,[.11,.30,1.38],dark,1.84,.28);
  block(truck,[.14,.15,1.51],chrome,1.88,.07);
  block(truck,[.13,.15,1.48],dark,-1.84,.11);

  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = 512;
  decalCanvas.height = 128;
  const decalContext = decalCanvas.getContext('2d');
  if (decalContext) {
    decalContext.fillStyle = '#142018';
    decalContext.font = '800 72px system-ui';
    decalContext.fillText('DRIVEWAY', 24, 84);
    decalContext.fillRect(25, 102, 420, 7);
  }
  const decal = new THREE.CanvasTexture(decalCanvas);
  decal.colorSpace = THREE.SRGBColorSpace;
  const decalMaterial = new THREE.MeshBasicMaterial({ map: decal, transparent: true, depthWrite: false });

  for (const side of [-1,1]) {
    const lettering = part(truck,new THREE.PlaneGeometry(1.77,.44),decalMaterial,-.68,.83,side*.83);
    lettering.rotation.y=side===1?0:Math.PI;
    block(truck,[.12,.14,.36],lamp,1.892,.43,side*.49);
    block(truck,[.07,.34,.15],tail,-1.815,.52,side*.65);
    block(truck,[.42,.06,.05],chrome,.74,.53,side*.68);
    block(truck,[.22,.1,.16],dark,1.18,.91,side*.82);
    block(truck,[1.69,.14,.025],dark,-.63,.56,side*.824);
    block(truck,[1.6,.065,.032],dark,-.67,1.05,side*.827);
    block(truck,[.04,.9,.028],dark,-.54,.87,side*.828);
    for (const x of [-1.15,1.13]) {
      const wheel=part(truck,new THREE.CylinderGeometry(.35,.35,.26,32),dark,x,-.12,side*.72);
      wheel.rotation.x=Math.PI/2;
      const rim=part(truck,new THREE.CylinderGeometry(.205,.205,.055,24),chrome,x,-.12,side*.865);
      rim.rotation.x=Math.PI/2;
      const cap=part(truck,new THREE.CylinderGeometry(.083,.083,.06,12),dark,x,-.12,side*.89);
      cap.rotation.x=Math.PI/2;
    }
  }
  for (let i=0;i<5;i++) block(truck,[.015,.018,.66],chrome,1.909,.22+i*.033);
  block(truck,[1.6,.055,.95],dark,-.56,1.40);

  block(scanner,[.85,1.17,.27],dark);
  block(scanner,[.74,1.05,.07],lime,0,0,.17);
  block(scanner,[.61,.57,.05],glass,0,.13,.222);
  tube(scanner,[[-.24,.12,.26],[-.12,.12,.26],[-.06,.22,.26],[.03,.05,.26],[.13,.17,.26],[.24,.12,.26]],.011,lamp);
  for (const x of [-.17,0,.17]) part(scanner,new THREE.SphereGeometry(.045,12,8),dark,x,-.31,.224);
  tube(scanner,[[0,.55,0],[.06,.72,0],[.23,.76,-.04],[.39,.66,-.08]],.035,dark);
  scanner.position.set(1.18,-.05,1.18);
  scanner.scale.setScalar(.6);

  const pose = (view: number, delta: number) => {
    scanner.scale.setScalar(THREE.MathUtils.damp(scanner.scale.x, view === 1 ? 1.26 : .69, 5, delta));
    scanner.rotation.y = THREE.MathUtils.damp(scanner.rotation.y, view === 1 ? -.25 : -.7, 5, delta);
    scanner.position.x = THREE.MathUtils.damp(scanner.position.x, view === 1 ? 1.32 : 1.72, 5, delta);
    truck.position.x = THREE.MathUtils.damp(truck.position.x, view === 1 ? -.66 : -.16, 5, delta);
    truck.scale.setScalar(THREE.MathUtils.damp(truck.scale.x, view === 1 ? .78 : 1, 5, delta));
  };
  return { pose, dispose: () => decal.dispose() };
}

function makeFixture(root: THREE.Group) {
  const base = new THREE.Group(), spout = new THREE.Group(), pipe = new THREE.Group(), ferrule = new THREE.Group();
  root.add(base,spout,pipe,ferrule);
  const brass = steel(0xc99955,.78,.24), nickel = steel(0xe5d3ab,.83,.24);
  const porcelain = steel(0xf7eee1,.05,.24), cobalt = steel(0x19449c,.23,.28);

  const ring=part(base,new THREE.CylinderGeometry(.72,.77,.16,48),porcelain,0,-.05,0);
  ring.scale.set(1,1,.78);
  part(base,new THREE.CylinderGeometry(.23,.25,.18,36),nickel,0,.11,0);
  part(base,new THREE.CylinderGeometry(.14,.18,.64,34),brass,0,.42,0);
  block(base,[.42,.12,.12],brass,.18,.51,.02);
  part(base,new THREE.CylinderGeometry(.07,.11,.44,24),brass,.34,.67,.02);
  const handle=part(base,new THREE.TorusGeometry(.12,.026,12,24),cobalt,.34,.89,.02);
  handle.rotation.x=.4;
  tube(spout,[[0,.7,0],[0,1.12,0],[.16,1.46,0],[.53,1.52,0],[.81,1.34,0],[.92,1.05,0]],.106,brass);
  part(spout,new THREE.CylinderGeometry(.114,.118,.09,28),nickel,.915,1.04,0);
  part(spout,new THREE.CylinderGeometry(.074,.074,.015,20),cobalt,.915,.989,0);

  tube(pipe,[[0,-.18,0],[0,-.55,0],[.23,-.84,0],[.57,-.84,0],[.74,-.56,0],[.78,-.40,-.22],[.96,-.37,-.24]],.12,brass);
  part(ferrule,new THREE.CylinderGeometry(.185,.185,.15,8),nickel,0,-.34,0);
  part(ferrule,new THREE.CylinderGeometry(.16,.16,.085,30),cobalt,0,-.14,0);
  for (const side of [-1,1]) {
    const brace=part(base,new THREE.CylinderGeometry(.055,.055,.12,16),nickel,side*.51,-.11,0);
    brace.rotation.z=side*.16;
  }

  const pose = (view: number, delta: number) => {
    const open = view === 1 ? 1 : 0;
    spout.position.y=THREE.MathUtils.damp(spout.position.y,open*.59,5,delta);
    spout.position.x=THREE.MathUtils.damp(spout.position.x,-open*.31,5,delta);
    pipe.position.y=THREE.MathUtils.damp(pipe.position.y,-open*.60,5,delta);
    pipe.position.x=THREE.MathUtils.damp(pipe.position.x,open*.38,5,delta);
    ferrule.position.x=THREE.MathUtils.damp(ferrule.position.x,-open*.54,5,delta);
  };
  return { pose };
}

export function mountExampleObject(host: HTMLElement, kind: string, stage: HTMLElement): () => void {
  const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true, powerPreference:'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setClearColor(0,0);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.1;
  host.append(renderer.domElement);

  const scene=new THREE.Scene();
  const pmrem=new THREE.PMREMGenerator(renderer);
  const room=new RoomEnvironment();
  const env=pmrem.fromScene(room,.05);
  scene.environment=env.texture;
  room.dispose();
  pmrem.dispose();
  const camera=new THREE.PerspectiveCamera(33,1,.1,35);
  const root=new THREE.Group();
  scene.add(root,new THREE.HemisphereLight(0xffebc2,0x526f94,1.5));
  const key=new THREE.DirectionalLight(0xfff5dc,3.5);
  key.position.set(3,5,5);
  const rim=new THREE.DirectionalLight(kind==='mechanic'?0xe0ffa1:0xc1d7ff,3);
  rim.position.set(-4,3,-3);
  scene.add(key,rim);
  const mechanic=kind==='mechanic';
  const model: { pose: (view: number, dt: number) => void; dispose?: () => void } = mechanic ? makeTruck(root) : makeFixture(root);
  root.rotation.y=mechanic?-.68:-.45;

  let frame=0;
  let visible=false;
  let previous=0;
  const draw=(now:number) => {
    if (!visible || document.hidden) { frame=0; return; }
    const dt=Math.min((now-(previous||now))/1000,.05);
    previous=now;
    const view=Number(stage.dataset.view ?? 0);
    const progress=Number(stage.dataset.progress ?? 0);
    const pointerX=Number(stage.style.getPropertyValue('--pointer-x')||0);
    const pointerY=Number(stage.style.getPropertyValue('--pointer-y')||0);
    const angle=mechanic?[-.62,.15,.87][view]:[-.45,.36,-.89][view];
    root.rotation.y=THREE.MathUtils.damp(root.rotation.y,angle+progress*.34+pointerX*.43,5,dt);
    root.rotation.x=THREE.MathUtils.damp(root.rotation.x,(mechanic ? .06 : -.08)+progress*.14+pointerY*.27,5,dt);
    root.position.y=(mechanic?-.2:-.18)+Math.sin(now/1500)*.045;
    model.pose(view,dt);
    renderer.render(scene,camera);
    frame=requestAnimationFrame(draw);
  };
  const start=() => {
    if (visible && !document.hidden && !frame) {
      previous=0;
      frame=requestAnimationFrame(draw);
    }
  };
  const resize=new ResizeObserver(() => {
    const {clientWidth:width,clientHeight:height}=host;
    if (!width || !height) return;
    camera.aspect=width/height;
    camera.position.set(0,mechanic?1.04:.50,Math.max(mechanic?7.0:6.6,(mechanic?7.3:4.6)/camera.aspect));
    camera.lookAt(0,mechanic ? .34 : .08,0);
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  });
  resize.observe(host);
  const observer=new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; start(); });
  observer.observe(host);
  document.addEventListener('visibilitychange',start);

  return () => {
    visible=false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    resize.disconnect();
    document.removeEventListener('visibilitychange',start);
    scene.traverse((item) => {
      if (item instanceof THREE.Mesh) { item.geometry.dispose(); item.material.dispose(); }
    });
    model.dispose?.();
    env.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
