import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { gsap } from "gsap";
import type { Layer, View } from "@/lib/anatomyParts";

export type Mark = "target" | "wrong";
export interface Look {
  /** Part ids to draw. */
  visible: string[];
  /** Hide the left arm and leg. */
  oneSide?: boolean;
  /** Fade everything that isn't marked. */
  dim?: boolean;
  marks?: Record<string, Mark>;
  /** Only these can be tapped; taps go through everything else. */
  pick?: string[];
}
export interface Focus {
  /** Part to look at. */
  id?: string;
  /** Or the parts to fit in the picture. Leave both out to fit everything that is drawn. */
  fit?: string[];
  view: View;
  zoom?: number;
  pull?: number;
}
export interface AnatomyScene {
  show: (look: Look) => Promise<void>;
  focus: (to: Focus, instant?: boolean) => void;
  zoom: (by: number) => void;
  dispose: () => void;
}

const FROM: Record<View, [number, number, number]> = {
  front: [0, 0.04, 1],
  back: [0, 0.08, -1],
  side: [-1, 0.05, 0.14],
  inner: [1, 0.05, 0.16],
  below: [0, -1, 0.3],
  above: [-0.12, 0.8, 0.72],
  corner: [-0.68, 0.12, 0.78],
  "back-corner": [-0.6, 0.22, -0.8],
};
const COLOURS: Record<Layer, string> = { bones: "#eee5d3", muscles: "#c8605a", tissue: "#6fb1dd" };
const MARKS: Record<Mark, string> = { target: "#22b36b", wrong: "#f0525f" };
const FOV = 28;
/** The trunk stays whole when the left limbs are hidden: half a pelvis looks broken. */
const WHOLE = new Set(["true-ribs", "false-ribs", "floating-ribs", "hip-bone", "costal-cartilage", "levator-ani"]);

export async function createAnatomyScene(canvas: HTMLCanvasElement, onPick?: (id: string) => void): Promise<AnatomyScene | null> {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 30);
  camera.position.set(0, 0.9, 4);
  // The lights travel with the camera, so a part is never in the dark.
  const key = new THREE.DirectionalLight(0xfff4e8, 2.1);
  key.position.set(-1.2, 1.6, 1.5);
  const fill = new THREE.DirectionalLight(0xdfeaff, 0.8);
  fill.position.set(2, -0.4, 1);
  camera.add(key, key.target, fill, fill.target);
  scene.add(camera, new THREE.HemisphereLight(0xffffff, 0xcfd6e6, 1.5));

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: false, enablePan: false, enableZoom: false, minDistance: 0.12, maxDistance: 6, rotateSpeed: 0.8 });

  // Draw only when something changes.
  let frame = 0;
  let gone = false;
  const draw = () => {
    if (!frame && !gone)
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
  };
  controls.addEventListener("change", draw);

  const materials = new Map<string, THREE.MeshStandardMaterial>();
  function material(layer: Layer, state: Mark | "plain" | "dim" | "ghost") {
    const id = `${layer}-${state}`;
    let m = materials.get(id);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide });
      if (state === "plain") m.color.set(COLOURS[layer]);
      else if (state === "dim") {
        m.color.set(layer === "bones" ? "#e3e4ea" : layer === "muscles" ? "#d9a9a5" : "#b9cfdf");
        if (layer === "muscles") Object.assign(m, { transparent: true, opacity: 0.3, depthWrite: false });
      } else if (state === "ghost") {
        // Drawn only where something is in front of the marked part, so hidden parts still show through.
        m.color.set(MARKS.target);
        Object.assign(m, { transparent: true, opacity: 0.42, depthWrite: false, depthFunc: THREE.GreaterDepth });
      } else {
        m.color.set(MARKS[state]);
        m.emissive.set(MARKS[state]);
        m.emissiveIntensity = 0.16;
      }
      materials.set(id, m);
    }
    return m;
  }

  type Piece = { id: string; left: boolean; layer: Layer; mesh: THREE.Mesh; ghost?: THREE.Mesh };
  const pieces: Piece[] = [];
  const loading = new Map<Layer, Promise<void>>();
  const loader = new GLTFLoader();
  const layerOf = new Map<string, Layer>();
  function load(layer: Layer) {
    let job = loading.get(layer);
    if (!job) {
      job = loader.loadAsync(`/anatomy/${layer}.glb`).then(({ scene: model }) => {
        if (gone) return;
        model.updateMatrixWorld(true);
        for (const mesh of [...model.children] as THREE.Mesh[]) {
          if (!mesh.isMesh) continue;
          (mesh.material as THREE.Material).dispose();
          const side = /_([LR])$/.exec(mesh.name)?.[1];
          const id = mesh.name.replace(/_[LR]$/, "");
          mesh.visible = false;
          layerOf.set(id, layer);
          pieces.push({ id, left: side === "L", layer, mesh });
          scene.add(mesh);
        }
      });
      // A failed download can be tried again.
      job.catch(() => loading.delete(layer));
      loading.set(layer, job);
    }
    return job;
  }

  let turn = 0;
  let look: Look = { visible: [] };
  async function show(next: Look) {
    const mine = ++turn;
    const { PART } = await import("@/lib/anatomyParts");
    await Promise.all([...new Set(next.visible.map((id) => PART.get(id)?.layer).filter((l) => !!l))].map((l) => load(l)));
    if (gone || mine !== turn) return;
    look = next;
    const visible = new Set(next.visible);
    for (const piece of pieces) {
      const { mesh, layer, id } = piece;
      const mark = next.marks?.[id];
      mesh.visible = visible.has(id) && !(next.oneSide && piece.left && !WHOLE.has(id));
      mesh.material = material(layer, mark ?? (next.dim ? "dim" : "plain"));
      const ghostly = mesh.visible && mark === "target";
      if (ghostly && !piece.ghost) {
        piece.ghost = new THREE.Mesh(mesh.geometry, material(layer, "ghost"));
        piece.ghost.renderOrder = 5;
        piece.ghost.raycast = () => {};
        mesh.add(piece.ghost);
      }
      if (piece.ghost) piece.ghost.visible = ghostly;
    }
    draw();
  }

  function bounds(ids?: string[]) {
    const box = new THREE.Box3();
    for (const p of pieces) if (p.mesh.visible && (!ids || ids.includes(p.id))) box.expandByObject(p.mesh);
    return box;
  }

  const spot = new THREE.Spherical();
  let move: gsap.core.Tween | undefined;
  let last: Focus | null = null;
  function focus(to: Focus, instant = false) {
    const box = bounds(to.id ? [to.id] : to.fit);
    if (box.isEmpty()) return;
    last = to;
    const target = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    if (to.id && to.pull) target.lerp(bounds().getCenter(new THREE.Vector3()), to.pull);
    const radius = Math.max(to.zoom ?? 0, (Math.max(size.x, size.y, size.z) / 2) * (to.id ? 1.25 : 1.2));
    const distance = radius / Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / Math.min(1, camera.aspect);
    const end = new THREE.Spherical().setFromVector3(new THREE.Vector3(...FROM[to.view]));
    spot.setFromVector3(camera.position.clone().sub(controls.target));
    // Turn the short way round.
    const by = THREE.MathUtils.euclideanModulo(end.theta - spot.theta + Math.PI, Math.PI * 2) - Math.PI;
    const start = { theta: spot.theta, phi: spot.phi, radius: spot.radius, at: controls.target.clone() };
    const step = { t: 0 };
    const place = () => {
      const { t } = step;
      spot.set(
        THREE.MathUtils.lerp(start.radius, distance, t),
        THREE.MathUtils.lerp(start.phi, end.phi, t),
        start.theta + by * t,
      );
      controls.target.lerpVectors(start.at, target, t);
      camera.position.setFromSpherical(spot).add(controls.target);
      camera.lookAt(controls.target);
      camera.near = Math.max(0.005, spot.radius / 60);
      camera.far = spot.radius + 4;
      camera.updateProjectionMatrix();
      draw();
    };
    move?.kill();
    if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      step.t = 1;
      place();
    } else move = gsap.to(step, { t: 1, duration: 0.85, ease: "power3.inOut", onUpdate: place });
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const before = Math.min(1, camera.aspect);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (last && before !== Math.min(1, camera.aspect)) focus(last, true);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // A tap picks a part; a drag turns the model.
  let down: { x: number; y: number } | null = null;
  const ray = new THREE.Raycaster();
  const press = (e: PointerEvent) => {
    move?.kill();
    down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
    // The wheel scrolls the page until she is using the model.
    controls.enableZoom = true;
  };
  const release = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    down = null;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2),
      camera,
    );
    const hit = ray.intersectObjects(pieces.filter((p) => p.mesh.visible && (!look.pick || look.pick.includes(p.id))).map((p) => p.mesh), false)[0];
    const piece = hit && pieces.find((p) => p.mesh === hit.object);
    if (piece) onPick?.(piece.id);
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType === "mouse") controls.enableZoom = false;
  };
  canvas.addEventListener("pointerdown", press, { capture: true });
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointerleave", leave);

  return {
    show,
    focus,
    zoom(by) {
      move?.kill();
      const offset = camera.position.clone().sub(controls.target);
      offset.setLength(THREE.MathUtils.clamp(offset.length() * by, controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(offset);
      draw();
    },
    dispose() {
      gone = true;
      move?.kill();
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", press, { capture: true });
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointerleave", leave);
      pieces.forEach((p) => p.mesh.geometry.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
