import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const cobalt = 0x347afa,
  ice = 0xfaffff,
  silver = 0xc3d6ed,
  navy = 0x224485;
function model() {
  const group = new THREE.Group();
  function part(geometry: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: color === silver ? 0.22 : 0.36,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  function box(w: number, h: number, d: number, r: number, c: number, x = 0, y = 0, z = 0) {
    return part(new RoundedBoxGeometry(w, h, d, 5, r), c, x, y, z);
  }
  function tube(points: number[][], r: number, c: number) {
    const path = new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)));
    part(new THREE.TubeGeometry(path, 48, r, 16), c);
    for (const v of [path.getPoint(0), path.getPoint(1)])
      part(new THREE.SphereGeometry(r, 16, 12), c, v.x, v.y, v.z);
  }
  return { group, part, box, tube };
}

function scope() {
  const { group, tube, part } = model();
  for (const sign of [-1, 1]) {
    tube(
      [
        [-21 + sign * 21, 67],
        [-21 + sign * 34, 63],
        [-21 + sign * 34, 36],
        [-21 + sign * 29, 16],
      ],
      5,
      silver,
    );
    tube(
      [
        [-21 + sign * 29, 16],
        [-21 + sign * 22, 3],
        [-21 + sign * 10, -5],
        [-21, -7],
      ],
      7,
      cobalt,
    );
    tube(
      [
        [-21 + sign * 21, 67],
        [-21 + sign * 14, 67],
      ],
      8,
      navy,
    );
  }
  tube(
    [
      [-21, -7],
      [-21, -33],
      [-13, -57],
      [12, -67],
      [40, -57],
      [50, -31],
      [50, -2],
    ],
    7.2,
    cobalt,
  );
  const end = new THREE.Group();
  for (const [r, d, z, c] of [
    [24, 11, 1, navy],
    [27, 9, 9, silver],
    [23, 6, 14, cobalt],
    [18, 4, 17, ice],
  ]) {
    const disc = part(new THREE.CylinderGeometry(r, r, d, 64), c, 0, 0, z);
    disc.rotation.x = Math.PI / 2;
    end.add(disc);
  }
  end.position.set(50, 7, 0);
  end.rotation.set(-0.32, -0.36, 0);
  group.add(end);
  return group;
}
function heart() {
  const { group, part, box } = model();
  const shape = new THREE.SphereGeometry(1, 96, 72);
  const pos = shape.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const a = Math.sqrt(x * x + 0.006);
    pos.setXYZ(
      i,
      68 * x * (1 + 0.24 * y),
      57 * y + 29 * a - 8 - 23 * Math.pow(Math.max(0, y), 6) * Math.exp(-a * a * 13),
      38 * z,
    );
  }
  shape.computeVertexNormals();
  part(shape, 0xff6373);
  box(47, 15, 9, 4, ice, 0, 0, 37);
  box(15, 47, 9, 4, ice, 0, 0, 37.1);
  return group;
}
function star() {
  const { group, part } = model();
  const shape = new THREE.SphereGeometry(1, 100, 56);
  const pos = shape.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const wave = Math.sin(5 * Math.atan2(y, x));
    const radius = 70 * (1 + 0.26 * wave * (1 - z * z));
    pos.setXYZ(i, x * radius, y * radius, 36 * z);
  }
  shape.computeVertexNormals();
  part(shape, 0xffc340);
  return group;
}

function bead(color: number) {
  const { group, part } = model();
  part(new THREE.SphereGeometry(75, 32, 24), color);
  return group;
}

function clipboard() {
  const { group, box, tube, part } = model();
  box(104, 132, 17, 8, 0x548fff);
  box(89, 112, 7, 3, ice, 0, -2, 10);
  for (const y of [23, -4, -31]) {
    box(40, 6, 4, 2, 0xa7c4ee, 12, y, 14);
    tube(
      [
        [-33, y, 16],
        [-27, y - 5, 16],
        [-18, y + 6, 16],
      ],
      3,
      0x3377fa,
    );
  }
  box(47, 20, 10, 5, 0xffbc44, 0, 52, 17);
  part(new THREE.TorusGeometry(10, 5, 16, 40), 0xffbc44, 0, 62, 15);
  return group;
}
function pill() {
  const { group, part } = model();
  for (const sign of [1, -1]) {
    const c = sign === 1 ? cobalt : ice;
    part(new THREE.CylinderGeometry(22, 22, 32, 48), c, 0, sign * 16);
    part(new THREE.SphereGeometry(22, 48, 32), c, 0, sign * 32);
  }
  part(new THREE.TorusGeometry(21.5, 1, 12, 48), silver).rotation.x = Math.PI / 2;
  return group;
}

export function mountSky(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
  camera.position.z = 1000;
  scene.add(new THREE.HemisphereLight(0xfffaff, 0xb6ceff, 1.98));
  const key = new THREE.DirectionalLight(0xfff6eb, 2.35);
  key.position.set(-4, 7, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd8faff, 2.5);
  rim.position.set(4, 5, -3);
  scene.add(rim);
  // Read the fallback illustrations as layout anchors so the WebGL
  // scene matches the first paint at every breakpoint.
  const anchors = canvas.parentElement!.querySelectorAll<HTMLElement>(".still i");
  const items = [
    { object: scope(), scale: 1.12, tilt: 0.34 },
    { object: heart(), scale: 1.09, tilt: -0.24 },
    { object: pill(), scale: 0.92, tilt: -0.76 },
    { object: clipboard(), scale: 0.98, tilt: -0.29 },
    { object: star(), scale: 1, tilt: -0.26 },
    { object: star(), scale: 1, tilt: 0.22 },
    { object: bead(0xb09afa), scale: 1, tilt: 0 },
    { object: bead(0x7be6d4), scale: 1, tilt: 0 },
  ].map((item) => ({ ...item, px: 0, py: 0, size: 0 }));
  items.forEach(({ object }) => scene.add(object));
  const cursor = new THREE.Vector2(),
    target = new THREE.Vector2();
  const pointer = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (e.clientY > rect.bottom || e.clientY < rect.top) return;
    target.set(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
    );
  };
  let width = 0,
    height = 0,
    frame = 0,
    last = 0;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    Object.assign(camera, { left: 0, right: width, top: height, bottom: 0 });
    camera.updateProjectionMatrix();
    items.forEach((item, i) => {
      const anchor = anchors[i];
      item.px = anchor.offsetLeft / width;
      item.py = anchor.offsetTop / height;
      item.size = anchor.offsetWidth / 200;
      item.object.visible = item.size > 0;
    });
  }
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 35) return;
    last = now;
    cursor.lerp(target, 0.09);
    items.forEach(({ object, px, py, size, tilt, scale }, i) => {
      if (!object.visible) return;
      const t = now * 0.0013 + i * 2;
      const near = Math.max(
        0,
        1 -
          Math.hypot((px - 0.5 - cursor.x / 2) * width, (py - 0.5 + cursor.y / 2) * height) /
            (210 * size),
      );
      object.scale.setScalar(scale * size * (1 + 0.1 * near));
      object.position.set(
        width * px + cursor.x * 9 * size,
        height * (1 - py) + (Math.sin(t) * 8 + cursor.y * 9) * size,
        0,
      );
      object.rotation.set(
        0.12 + 0.11 * Math.sin(t * 0.7) - cursor.y * 0.16,
        (i % 2 ? -0.28 : 0.22) + cursor.x * 0.25 + Math.cos(t * 0.8) * 0.11 + near * 0.46,
        tilt + 0.055 * Math.cos(t),
      );
    });
    renderer.render(scene, camera);
    if (!canvas.classList.contains("ready")) canvas.classList.add("ready");
  }
  const observer = new ResizeObserver(resize);
  resize();
  observer.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = requestAnimationFrame(draw);
  });
  visibility.observe(canvas);
  window.addEventListener("pointermove", pointer);
  return () => {
    observer.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", pointer);
    canvas.classList.remove("ready");
    scene.traverse((mesh) => {
      if (mesh instanceof THREE.Mesh) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    });
    renderer.dispose();
    // Gone from the page for good (not a reduced-motion switch or React's dev re-run, which reuse this
    // canvas): hand the WebGL context back now. iOS only allows a few and frees them late.
    setTimeout(() => {
      if (!canvas.isConnected) renderer.forceContextLoss();
    });
  };
}
