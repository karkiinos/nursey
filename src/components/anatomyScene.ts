import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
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
/** One model in the deck: what it shows and where it is seen from. */
export interface Card {
  look: Look;
  focus: Focus;
}
export interface AnatomyScene {
  /** Puts card `at` in the middle with its neighbours waiting at the sides, sliding there from the card before. */
  deck: (cards: Card[], at: number) => Promise<void>;
  /** The green part flashes. */
  cheer: () => void;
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

// Models already downloaded are reused when a test opens its own canvas.
THREE.Cache.enabled = true;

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
  const sharpness = () => Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 1.75 : 2);
  const draw = () => {
    if (!frame && !gone)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (cards.length) renderDeck();
        else renderer.render(scene, camera);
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

  type Piece = { id: string; left: boolean; layer: Layer; mesh: THREE.Mesh; box: THREE.Box3; ghost?: THREE.Mesh };
  const pieces: Piece[] = [];
  const loading = new Map<Layer, Promise<void>>();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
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
          scene.add(mesh);
          // Parts never move, so their place and size are worked out once.
          mesh.updateMatrixWorld(true);
          mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
          pieces.push({ id, left: side === "L", layer, mesh, box: new THREE.Box3().setFromObject(mesh) });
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
    apply(next);
    draw();
  }

  const visibleIn = new WeakMap<Look, Set<string>>();
  let applied: Look | null = null;
  let dressed = 0; // how many pieces had arrived then
  function apply(next: Look) {
    look = next;
    if (applied === next && dressed === pieces.length) return;
    applied = next;
    dressed = pieces.length;
    let visible = visibleIn.get(next);
    if (!visible) visibleIn.set(next, (visible = new Set(next.visible)));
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
        piece.ghost.updateMatrixWorld(true);
        piece.ghost.matrixAutoUpdate = piece.ghost.matrixWorldAutoUpdate = false;
      }
      if (piece.ghost) piece.ghost.visible = ghostly;
    }
  }

  function bounds(ids?: string[]) {
    const box = new THREE.Box3();
    for (const p of pieces) if (p.mesh.visible && (!ids || ids.includes(p.id))) box.union(p.box);
    return box;
  }

  const spot = new THREE.Spherical();
  let move: gsap.core.Tween | undefined;
  let last: Focus | null = null;
  /** Where the camera goes for a focus, measured from what is drawn now. */
  function aim(to: Focus) {
    const box = bounds(to.id ? [to.id] : to.fit);
    if (box.isEmpty()) return null;
    const target = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    if (to.id && to.pull) target.lerp(bounds().getCenter(new THREE.Vector3()), to.pull);
    const radius = Math.max(to.zoom ?? 0, (Math.max(size.x, size.y, size.z) / 2) * (to.id ? 1.25 : 1.2));
    const distance = radius / Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / Math.min(1, camera.aspect);
    return { target, distance, end: new THREE.Spherical().setFromVector3(new THREE.Vector3(...FROM[to.view])) };
  }
  function focus(to: Focus, instant = false) {
    const aimed = aim(to);
    if (!aimed) return;
    last = to;
    const { target, distance, end } = aimed;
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

  // The deck. Every model is the same meshes drawn again with its own colours, camera and spot on the canvas.
  let cards: Card[] = [];
  /** Where each card is seen from. Forgotten when the canvas changes shape. */
  let aims = new WeakMap<Card, NonNullable<ReturnType<typeof aim>>>();
  const slide = { at: 0 };
  let seen = "";
  let sliding: gsap.core.Tween | undefined;
  /** Puts the camera where card i is seen from; `swing` turns it, so models spin into place. */
  function pose(i: number, swing = 0, back = 0) {
    let aimed = aims.get(cards[i]);
    if (!aimed) {
      const found = aim(cards[i].focus);
      if (!found) return;
      aims.set(cards[i], (aimed = found));
    }
    const at = new THREE.Spherical(aimed.distance * (1.12 + back), aimed.end.phi, aimed.end.theta + swing);
    camera.position.setFromSpherical(at).add(aimed.target);
    camera.lookAt(aimed.target);
    camera.near = Math.max(0.005, at.radius / 60);
    camera.far = at.radius + 4;
    camera.updateProjectionMatrix();
    return aimed.target;
  }
  function renderDeck() {
    const { clientWidth: w, clientHeight: h } = canvas;
    const settled = !sliding?.isActive();
    const now = THREE.MathUtils.clamp(Math.round(slide.at), 0, cards.length - 1);
    const saved = { position: camera.position.clone(), turn: camera.quaternion.clone(), near: camera.near, far: camera.far };
    const restore = () => {
      camera.position.copy(saved.position);
      camera.quaternion.copy(saved.turn);
      Object.assign(camera, { near: saved.near, far: saved.far });
      camera.updateProjectionMatrix();
    };
    renderer.autoClear = false;
    renderer.clear();
    // Past 1.5 a model has slid off the faded edge, so it is not worth drawing.
    const order = cards.map((_, i) => i).filter((i) => Math.abs(i - slide.at) < 1.5 && i !== now);
    for (const i of [...order, now]) {
      const off = i - slide.at;
      const far = Math.min(1, Math.abs(off));
      const size = THREE.MathUtils.lerp(1, 0.4, far);
      apply(cards[i].look);
      // The middle model keeps the angle she turned it to.
      if (i === now && settled) restore();
      else pose(i, -off * 0.95, far * 0.45); // the waiting ones are seen whole
      renderer.setViewport(w / 2 + off * Math.max(w * 0.37, 120) - (w * size) / 2, h * 0.5 - (h * size) / 2, w * size, h * size);
      renderer.clearDepth();
      renderer.render(scene, camera);
    }
    renderer.setViewport(0, 0, w, h);
    restore();
  }
  async function deck(next: Card[], at: number) {
    const mine = ++turn;
    const { PART } = await import("@/lib/anatomyParts");
    const parts = new Set(next.flatMap((c) => c.look.visible));
    await Promise.all([...new Set([...parts].map((id) => PART.get(id)?.layer).filter((l) => !!l))].map((l) => load(l)));
    if (gone || mine !== turn) return;
    const before = cards.length ? Math.round(slide.at) : -1;
    cards = next;
    const arrive = () => {
      apply(cards[at].look);
      const target = pose(at);
      if (target) controls.target.copy(target);
      controls.update();
      draw();
    };
    if (before === at) {
      // Same model, maybe a new place to look (showing where a missed part is).
      const to = JSON.stringify(cards[at].focus);
      if (!sliding && to !== seen) {
        apply(cards[at].look);
        focus(cards[at].focus);
      }
      seen = to;
      draw();
      return;
    }
    seen = JSON.stringify(cards[at].focus);
    move?.kill();
    sliding?.kill();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) {
      slide.at = at;
      return arrive();
    }
    // The first model flies in from the side.
    if (before < 0) slide.at = at - 0.9;
    controls.enabled = false;
    sliding = gsap.to(slide, {
      at,
      duration: 0.75,
      ease: "power3.out",
      onUpdate: draw,
      onComplete: () => {
        sliding = undefined;
        controls.enabled = true;
        arrive();
      },
    });
  }
  const glow = { on: 0.16 };
  function cheer() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(glow, { on: 1.1 }, {
      on: 0.16,
      duration: 0.8,
      ease: "power2.out",
      overwrite: true,
      onUpdate: () => {
        materials.forEach((m, id) => id.endsWith("-target") && (m.emissiveIntensity = glow.on));
        draw();
      },
    });
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const before = Math.min(1, camera.aspect);
    renderer.setPixelRatio(sharpness());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    aims = new WeakMap();
    camera.updateProjectionMatrix();
    if (cards.length && !sliding) {
      const i = Math.round(slide.at);
      apply(cards[i].look);
      const target = pose(i);
      if (target) controls.target.copy(target);
    } else if (last && before !== Math.min(1, camera.aspect)) focus(last, true);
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
    deck,
    cheer,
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
      sliding?.kill();
      gsap.killTweensOf(glow);
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", press, { capture: true });
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointerleave", leave);
      pieces.forEach((p) => p.mesh.geometry.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      // Gone from the page for good (not React's dev re-run, which reuses this canvas): hand the WebGL
      // context back now. iOS only allows a few and frees them late.
      setTimeout(() => {
        if (!canvas.isConnected) renderer.forceContextLoss();
      });
    },
  };
}
