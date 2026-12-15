import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { gsap } from "gsap";

export type BearScene = {
  play: (kind: number) => void;
  look: (x: number, y: number) => void;
  dispose: () => void;
};

// The named pivots and material slots are exported by scripts/build-study-bear.py.
export async function createBearScene(
  canvas: HTMLCanvasElement,
  reading: boolean,
): Promise<BearScene | null> {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const { scene: model } = await new GLTFLoader().loadAsync("/study-bear.glb");
  const head = model.getObjectByName("Head")!;
  const arm = model.getObjectByName("WaveArm")!;
  const eyes = ["EyeL", "EyeR"].map((name) => model.getObjectByName(name)!);
  const book = model.getObjectByName("OpenBook");
  if (book) {
    book.visible = reading;
    if (reading) {
      model.getObjectByName("Books")!.visible = false;
      arm.visible = false;
      model.getObjectByName("RestArm")!.visible = false;
    }
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);
  const bounds = new THREE.Box3();
  model.updateMatrixWorld(true);
  model.traverseVisible((part) => {
    if (part instanceof THREE.Mesh) bounds.expandByObject(part);
  });
  const height = bounds.max.y - bounds.min.y;
  const radius = height * 0.55;
  model.position.sub(bounds.getCenter(new THREE.Vector3()));
  const camera = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.01, 50);
  camera.position.set(0, 1.1, 12);
  camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xfff4eb, 2.05);
  key.position.set(-3, 6, 6);
  const edge = new THREE.DirectionalLight(0xe3f0ff, 2.1);
  edge.position.set(4, 3, -4);
  const fill = new THREE.HemisphereLight(0xfffaff, 0xffe7de, 1.75);
  scene.add(key, edge, fill);

  // Draw only when a pose, colour or size changes.
  const pose = { turn: 0, lift: 0, lean: 0, wave: 0, nod: 0, blink: 1, tilt: 0 };
  const focus = { x: 0, y: 0 };
  const restArm = arm.rotation.z;
  const render = () => {
    head.rotation.set(focus.y + pose.nod, focus.x, pose.tilt);
    arm.rotation.z = restArm + pose.wave;
    eyes.forEach((eye) => {
      eye.scale.y = pose.blink;
    });
    pivot.rotation.set(0, pose.turn - 0.08, pose.lean);
    pivot.position.y = pose.lift * height;
    renderer.render(scene, camera);
  };

  const pink: Record<string, number> = { Scrubs: 0xffa6ca, Trim: 0xe76e9f, Cross: 0xff79ac };
  const materials = new Map<THREE.MeshStandardMaterial, THREE.Color>();
  const meshes = new Set<THREE.BufferGeometry>();
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    meshes.add(object.geometry);
    for (const m of [object.material].flat()) materials.set(m, m.color.clone());
  });
  function recolour() {
    const blush = document.documentElement.dataset.theme === "blush";
    materials.forEach((original, mat) => {
      if (blush && pink[mat.name]) mat.color.setHex(pink[mat.name]);
      else mat.color.copy(original);
    });
    render();
  }
  function resize() {
    const size = Math.max(1, Math.round(canvas.clientWidth * Math.min(Math.max(2, devicePixelRatio), 3)));
    renderer.setSize(size, size, false);
    render();
  }
  const theme = new MutationObserver(recolour);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  recolour();

  let action: gsap.core.Timeline | undefined;
  return {
    look(x, y) {
      gsap.to(focus, {
        x: x * 0.62,
        y: y * 0.44,
        duration: 0.32,
        ease: "power2.out",
        overwrite: true,
        onUpdate: render,
      });
    },
    play(kind) {
      action?.kill();
      Object.assign(pose, { turn: 0, lift: 0, lean: 0, wave: 0, nod: 0, blink: 1, tilt: 0 });
      action = gsap.timeline({ onUpdate: render });
      action.to(pose, { blink: 0.08, duration: 0.085, yoyo: true, repeat: 1 }, 0);
      if (kind === 0) {
        action.to(pose, { tilt: 0.18, lean: 0.04, duration: 0.44, repeat: 1, yoyo: true }, 0);
        if (reading) action.to(pose, { nod: 0.24, duration: 0.22, repeat: 3, yoyo: true }, 0);
        else action.to(pose, { wave: 0.55, duration: 0.17, ease: "sine.inOut", repeat: 5, yoyo: true }, 0);
      } else if (kind === 1) {
        action
          .to(
            pose,
            { lift: 0.038, lean: -0.13, duration: 0.21, ease: "power1.out", yoyo: true, repeat: 1 },
            0,
          )
          .to(pose, { lift: 0.035, lean: 0.11, duration: 0.17, ease: "power1.out", yoyo: true, repeat: 1 });
      } else {
        action
          .to(pose, { turn: Math.PI * 2, duration: 1.02, ease: "power2.inOut" }, 0)
          .to(pose, { lift: 0.037, duration: 0.51, repeat: 1, yoyo: true }, 0);
      }
    },
    dispose() {
      theme.disconnect();
      observer.disconnect();
      action?.kill();
      gsap.killTweensOf(focus);
      materials.forEach((_, mat) => mat.dispose());
      meshes.forEach((geometry) => geometry.dispose());
      renderer.dispose();
      // Gone from the page for good (not a reduced-motion pause or React's dev re-run, which reuse this
      // canvas): hand the WebGL context back now. iOS only allows a few and frees them late.
      setTimeout(() => {
        if (!canvas.isConnected) renderer.forceContextLoss();
      });
    },
  };
}
