import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { gsap } from "gsap";

export type ChestScene = {
  /** Falls in and lands with a squash. */
  drop: () => Promise<void>;
  /** Rattles, as if something wants out. */
  shake: () => Promise<void>;
  /** Lid up, light and coins out. */
  open: () => Promise<void>;
  dispose: () => void;
};

const W = 2.2; // width
const H = 0.95; // height of the box
const D = 1.45; // depth
const WALL = 0.13;

function heart(size: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9);
  s.bezierCurveTo(-1.5, 0.1, -0.95, 1.15, 0, 0.5);
  s.bezierCurveTo(0.95, 1.15, 1.5, 0.1, 0, -0.9);
  return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 14 }).scale(size, size, size).center();
}

/** Half a barrel lying on its side, `inset` smaller than the box all round. */
function barrel(width: number, radius: number, inner: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, radius, 0, Math.PI, false);
  s.absarc(0, 0, inner, Math.PI, 0, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 0.08, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 28 });
  g.center().rotateY(Math.PI / 2);
  g.computeBoundingBox();
  return g.translate(0, -g.boundingBox!.min.y, 0);
}

/** The daily chest: a rounded toy chest with a heart lock. Drawn live, so the lid really opens. */
export function createChestScene(canvas: HTMLCanvasElement, golden: boolean): ChestScene | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.05);
  room.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  camera.position.set(0, 2.75, 8.1);
  camera.lookAt(0, 0.92, 0);
  const sun = new THREE.DirectionalLight(0xfff3dd, 2.1);
  sun.position.set(-3, 6, 5);
  const rim = new THREE.DirectionalLight(0x9cc8ff, 2);
  rim.position.set(4, 3, -4);
  const glow = new THREE.PointLight(0xffd978, 0, 7, 1.4);
  glow.position.set(0, 0.95, 0.1);
  scene.add(sun, rim, glow);

  const paint = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const wood = golden ? paint("#ffc02e", 0.32, 0.25) : paint("#2f74f2", 0.42);
  const panel = golden ? paint("#ffdf80", 0.36, 0.15) : paint("#5b9bff", 0.45);
  const trim = golden ? paint("#fff6e0", 0.35, 0.1) : paint("#ffca3a", 0.28, 0.28);
  const dark = paint(golden ? "#7a4a06" : "#12306b", 0.9);
  const red = paint("#ff4f6d", 0.28);
  const light = new THREE.MeshBasicMaterial({ color: "#fff0b8", transparent: true, opacity: 0 });

  const chest = new THREE.Group();
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = chest) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, r = 0.06) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

  // The box: four walls and a floor, so it's really hollow.
  part(box(W, H, WALL), wood, 0, H / 2, D / 2 - WALL / 2);
  part(box(W, H, WALL), wood, 0, H / 2, -D / 2 + WALL / 2);
  for (const s of [-1, 1]) part(box(WALL, H, D), wood, s * (W / 2 - WALL / 2), H / 2, 0);
  part(box(W - 0.1, 0.12, D - 0.1), dark, 0, 0.08, 0);
  part(new THREE.PlaneGeometry(W - WALL * 2, D - WALL * 2).rotateX(-Math.PI / 2), light, 0, H * 0.62, 0);
  part(box(W - 0.72, H - 0.42, 0.08, 0.04), panel, 0, H / 2 - 0.02, D / 2);
  for (const s of [-1, 1]) {
    part(box(0.2, H + 0.05, D + 0.09, 0.05), trim, s * (W / 2 - 0.2), H / 2, 0);
    part(new THREE.TorusGeometry(0.17, 0.045, 10, 24).rotateY(Math.PI / 2), trim, s * (W / 2 + 0.05), H * 0.56, 0);
    for (const z of [-1, 1]) part(new THREE.SphereGeometry(0.13, 18, 14), trim, s * (W / 2 - 0.2), 0.02, z * (D / 2 - 0.16));
  }
  part(box(W + 0.07, 0.13, D + 0.07, 0.05), trim, 0, 0.1, 0);
  // A rim round the top edge, open in the middle.
  part(box(W + 0.07, 0.13, 0.17, 0.05), trim, 0, H - 0.05, D / 2 - 0.05);
  part(box(W + 0.07, 0.13, 0.17, 0.05), trim, 0, H - 0.05, -D / 2 + 0.05);

  // The lid turns on a hinge along the back.
  const lid = new THREE.Group();
  lid.position.set(0, H + 0.02, -D / 2);
  chest.add(lid);
  part(barrel(W, D / 2, D / 2 - WALL), wood, 0, 0, D / 2, lid);
  for (const s of [-1, 1]) {
    part(barrel(0.2, D / 2 + 0.045, D / 2 - 0.05), trim, s * (W / 2 - 0.2), 0, D / 2, lid);
    const end = new THREE.CircleGeometry(D / 2 - 0.05, 30, 0, Math.PI).rotateY((s * Math.PI) / 2);
    part(end, wood, s * (W / 2 - 0.06), 0, D / 2, lid);
    part(end.clone().rotateY(Math.PI), dark, s * (W / 2 - 0.08), 0, D / 2, lid);
  }
  part(box(W + 0.07, 0.13, 0.15, 0.05), trim, 0, 0.05, D - 0.03, lid);
  const lock = new THREE.Group();
  lock.position.set(0, -0.04, D + 0.09);
  lid.add(lock);
  part(box(0.56, 0.6, 0.13, 0.12), trim, 0, 0, 0, lock);
  part(heart(0.17), red, 0, 0.02, 0.1, lock);

  const stage = new THREE.Group();
  stage.add(chest);
  scene.add(stage);

  // A soft shadow and, once open, a column of light.
  const soft = (inner: string, outer: string) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  };
  const shade = new THREE.MeshBasicMaterial({ map: soft("rgba(3,12,34,.62)", "rgba(3,12,34,0)"), transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3).rotateX(-Math.PI / 2), shade);
  shadow.position.y = -0.1;
  scene.add(shadow);
  const beam = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { power: { value: 0 }, colour: { value: new THREE.Color("#ffd76a") } },
    vertexShader: "varying float h; varying float edge; void main() { h = uv.y; vec4 at = modelViewMatrix * vec4(position, 1.); edge = abs(dot(normalize(normalMatrix * normal), normalize(-at.xyz))); gl_Position = projectionMatrix * at; }",
    fragmentShader: "varying float h; varying float edge; uniform float power; uniform vec3 colour; void main() { gl_FragColor = vec4(colour, pow(1. - h, 1.6) * smoothstep(0., .85, edge) * power * .4); }",
  });
  for (const [top, bottom, depth] of [[1.75, 0.85, 0.5], [1.25, 0.55, 0.4]]) {
    const rays = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, 3.1, 40, 1, true), beam);
    rays.scale.z = depth;
    rays.position.set(0, H + 1.4, 0);
    scene.add(rays);
  }

  // Coins and sparkles that jump out.
  const coin = new THREE.CylinderGeometry(0.13, 0.13, 0.045, 22).rotateX(Math.PI / 2);
  const gold = paint("#ffcf45", 0.24, 0.35);
  const spark = new THREE.OctahedronGeometry(0.06);
  const shine = new THREE.MeshBasicMaterial({ color: "#fff3c4" });
  type Bit = { mesh: THREE.Mesh; speed: THREE.Vector3; spin: THREE.Vector3; life: number };
  const bits: Bit[] = [];
  const burst = () => {
    for (let i = 0; i < 44; i++) {
      const isCoin = i < 20;
      const mesh = new THREE.Mesh(isCoin ? coin : spark, isCoin ? gold : shine);
      mesh.position.set((Math.random() - 0.5) * 1.4, H * 0.8, (Math.random() - 0.5) * 0.7);
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      scene.add(mesh);
      bits.push({
        mesh,
        speed: new THREE.Vector3((Math.random() - 0.5) * 3.6, 3.6 + Math.random() * 3.2, (Math.random() - 0.3) * 1.9),
        spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0),
        life: 1.3 + Math.random() * 0.7,
      });
    }
  };

  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const pose = { y: 0, squash: 0, light: 0 };
  let idle = false;
  let clock = 0;
  const frame = (_: number, ms: number) => {
    const dt = Math.min(ms / 1000, 0.05);
    clock += dt;
    stage.position.y = pose.y;
    stage.scale.set(1 + pose.squash * 0.5, 1 - pose.squash, 1 + pose.squash * 0.5);
    stage.rotation.y = -0.24 + Math.sin(clock * 0.8) * 0.05;
    // Waiting to be tapped: a small hop every couple of seconds.
    if (idle) {
      const hop = Math.max(0, Math.sin(((clock % 2.2) / 0.5) * Math.PI)) * (clock % 2.2 < 0.5 ? 1 : 0);
      stage.position.y += hop * 0.16;
      chest.rotation.z = Math.sin(clock * 24) * 0.022 * hop;
      lid.rotation.x = -0.08 * hop;
    }
    const far = Math.min(1, Math.max(0, stage.position.y / 4));
    shadow.scale.setScalar(1 - far * 0.55);
    shade.opacity = 1 - far * 0.8;
    light.opacity = pose.light;
    glow.intensity = pose.light * 5.5;
    beam.uniforms.power.value = pose.light * (0.88 + Math.sin(clock * 5) * 0.1);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life -= dt;
      b.speed.y -= 9.5 * dt;
      b.mesh.position.addScaledVector(b.speed, dt);
      b.mesh.rotation.x += b.spin.x * dt;
      b.mesh.rotation.y += b.spin.y * dt;
      b.mesh.scale.setScalar(Math.min(1, Math.max(0.001, b.life * 2.4)));
      if (b.life <= 0) {
        b.mesh.removeFromParent();
        bits.splice(i, 1);
      }
    }
    renderer.render(scene, camera);
  };
  pose.y = 7;
  gsap.ticker.add(frame);

  let gone = false;
  const play = (build: (t: gsap.core.Timeline) => void) =>
    new Promise<void>((done) => {
      if (gone) return done();
      const t = gsap.timeline({ onComplete: done });
      build(t);
    });

  return {
    async drop() {
      await play((t) =>
        t
          .fromTo(pose, { y: 6.2 }, { y: 0, duration: 0.52, ease: "power2.in" })
          .fromTo(pose, { squash: 0 }, { squash: 0.24, duration: 0.07, ease: "power2.out" })
          .to(pose, { squash: -0.09, duration: 0.13, ease: "power1.inOut" })
          .to(pose, { y: 0.34, duration: 0.15, ease: "power2.out" }, "<")
          .fromTo(lid.rotation, { x: 0 }, { x: -0.22, duration: 0.14, yoyo: true, repeat: 1 }, "<")
          .to(pose, { y: 0, duration: 0.14, ease: "power2.in" })
          .to(pose, { squash: 0.1, duration: 0.06 })
          .to(pose, { squash: 0, duration: 0.45, ease: "elastic.out(1, .45)" }),
      );
      clock = 0.6;
      idle = true;
    },
    async shake() {
      idle = false;
      await play((t) => {
        for (let i = 0; i < 9; i++) t.to(chest.rotation, { z: (i % 2 ? 1 : -1) * (0.03 + i * 0.007), duration: 0.058, ease: "sine.inOut" });
        t.to(chest.rotation, { z: 0, duration: 0.06 })
          .to(pose, { light: 0.3, duration: 0.5 }, 0)
          .to(lid.rotation, { x: -0.1, duration: 0.5, ease: "power1.in" }, 0)
          .to(pose, { squash: 0.17, duration: 0.17, ease: "power2.out" });
      });
    },
    async open() {
      idle = false;
      burst();
      await play((t) =>
        t
          .to(pose, { squash: -0.1, duration: 0.11, ease: "power2.out" })
          .to(pose, { squash: 0, duration: 0.7, ease: "elastic.out(1, .4)" })
          .to(lid.rotation, { x: -1.92, duration: 0.78, ease: "back.out(1.7)" }, 0)
          .to(pose, { light: 1, duration: 0.32 }, 0),
      );
    },
    dispose() {
      gone = true;
      observer.disconnect();
      gsap.ticker.remove(frame);
      gsap.killTweensOf([pose, lid.rotation, chest.rotation]);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      for (const thing of [coin, spark, gold, shine, shade.map!, env, pmrem]) thing.dispose();
      renderer.dispose();
      // See bearScene: hand the WebGL context back once the canvas has left the page for good.
      setTimeout(() => {
        if (!canvas.isConnected) renderer.forceContextLoss();
      });
    },
  };
}
