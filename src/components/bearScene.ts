import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { gsap } from "gsap";
import { FURS, SHIRTS, SLOTS, type BearLook, type Slot } from "@/lib/bear";

export type BearScene = {
  play: (kind: number) => void;
  look: (x: number, y: number) => void;
  /** Spin the bear by this many radians (dragging it in the closet). */
  turn: (by: number) => void;
  dress: (look: BearLook) => Promise<void>;
  dispose: () => void;
};

// Where the right arm starts, rests and reaches. Keep in step with scripts/build-bear.py.
const SHOULDER = new THREE.Vector3(0.66, 1.38, 0.02);
const PAW = new THREE.Vector3(0.98, 0.7, 0.1);
const HOLD = new THREE.Vector3(1.0, 1.04, 0.64);
const BOTH = new THREE.Vector3(0.72, 1.0, 0.8);
const TOP_WITH_CAP = 3.42;

function reach(to: THREE.Vector3, side: 1 | -1) {
  const from = PAW.clone().sub(SHOULDER).normalize();
  const dir = to.clone().sub(SHOULDER).normalize();
  from.x *= side;
  dir.x *= side;
  return new THREE.Quaternion().setFromUnitVectors(from, dir);
}

// Every page has a bear, so its models are read once and copied. The copy owns its shapes and colours, so free() is safe.
const models = new Map<string, Promise<THREE.Group>>();
async function loadModel(url: string) {
  let model = models.get(url);
  if (!model) {
    model = new GLTFLoader().loadAsync(url).then((g) => g.scene);
    models.set(url, model);
    model.catch(() => models.delete(url)); // try again next time
  }
  const copy = (await model).clone(true);
  const materials = new Map<THREE.Material, THREE.Material>();
  const own = (m: THREE.Material) => {
    if (!materials.has(m)) materials.set(m, m.clone());
    return materials.get(m)!;
  };
  copy.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
  });
  return copy;
}

function free(object: THREE.Object3D) {
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) m.dispose();
  });
}

// The named pivots and material slots are exported by scripts/build-bear.py.
export async function createBearScene(
  canvas: HTMLCanvasElement,
  reading: boolean,
  firstLook: BearLook,
): Promise<BearScene | null> {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const model = await loadModel("/bear/bear.glb");
  const part = (name: string) => model.getObjectByName(name)!;
  const body = part("Bear");
  const head = part("Head");
  const armL = part("ArmL");
  const armR = part("ArmR");
  const eyes = [part("EyeL"), part("EyeR")];
  part("OpenBook").visible = reading;

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  camera.position.set(0, 1.4, 12);
  camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xfff1e2, 2.0);
  key.position.set(-3, 5, 6);
  const edge = new THREE.DirectionalLight(0xe3f0ff, 1.7);
  edge.position.set(4, 3, -4);
  const fill = new THREE.HemisphereLight(0xfffaff, 0xffe9e0, 1.95);
  scene.add(key, edge, fill);

  // Draw only when a pose, colour or size changes.
  const pose = { turn: 0, lift: 0, lean: 0, wave: 0, nod: 0, blink: 1, tilt: 0 };
  const focus = { x: 0, y: 0 };
  let yaw = 0;
  let prepared = false;
  let height = TOP_WITH_CAP;
  const restL = new THREE.Quaternion();
  const restR = new THREE.Quaternion();
  const raise = new THREE.Quaternion();
  const Z = new THREE.Vector3(0, 0, 1);
  const render = () => {
    if (!prepared) return;
    head.rotation.set(focus.y + pose.nod, focus.x, pose.tilt);
    armL.quaternion.copy(restL).premultiply(raise.setFromAxisAngle(Z, -pose.wave));
    armR.quaternion.copy(restR);
    eyes.forEach((eye) => {
      eye.scale.y = pose.blink;
    });
    pivot.rotation.set(0, yaw + pose.turn - 0.1, pose.lean);
    pivot.position.y = pose.lift * height;
    renderer.render(scene, camera);
  };

  const paintable = new Map<string, THREE.MeshStandardMaterial[]>();
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of [o.material].flat()) paintable.set(m.name, [...(paintable.get(m.name) ?? []), m]);
  });
  // The cheeks fade out through their vertex alpha.
  paintable.get("Blush")?.forEach((m) => Object.assign(m, { transparent: true, depthWrite: false }));
  let look = firstLook;
  function recolour() {
    const fur = FURS.find((f) => f.id === look.fur) ?? FURS[0];
    const shirtId = look.shirt ?? (document.documentElement.dataset.theme === "blush" ? "pink" : "blue");
    const shirt = SHIRTS.find((s) => s.id === shirtId) ?? SHIRTS[0];
    const colours = { Fur: fur.main, FurLight: fur.second, Shirt: shirt.main };
    for (const [name, colour] of Object.entries(colours)) paintable.get(name)?.forEach((m) => m.color.set(colour));
    render();
  }

  /** Fit the bear and whatever it wears; a tall hat or wings zoom out a little. */
  function frame() {
    const { x, y, z } = pivot.rotation;
    const { y: lift } = pivot.position;
    pivot.rotation.set(0, 0, 0);
    pivot.position.y = 0;
    model.position.set(0, 0, 0);
    pivot.updateMatrixWorld(true);
    const box = new THREE.Box3();
    model.traverseVisible((o) => {
      if (o instanceof THREE.Mesh) box.expandByObject(o);
    });
    height = Math.max(box.max.y, TOP_WITH_CAP);
    const radius = Math.max(height * 0.55, Math.max(box.max.x, -box.min.x) * 1.06);
    model.position.y = -height / 2;
    Object.assign(camera, { left: -radius, right: radius, top: radius, bottom: -radius });
    camera.updateProjectionMatrix();
    pivot.rotation.set(x, y, z);
    pivot.position.y = lift;
  }

  const worn = new Map<Slot, { id: string; object: THREE.Object3D }>();
  // Sleeves and cheek stickers: pieces named On<Pivot> hang on that pivot, so they move with the arm or head.
  const pivots: Record<string, THREE.Object3D> = { OnHead: head, OnArmL: armL, OnArmR: armR };
  const pinned = new Map<THREE.Object3D, THREE.Object3D[]>();
  function pin(object: THREE.Object3D) {
    const found: [THREE.Object3D, THREE.Object3D][] = [];
    object.traverse((o) => {
      const to = pivots[/^On(Head|ArmL|ArmR)(?!.*Mesh)/.exec(o.name)?.[0] ?? ""];
      if (to) found.push([o, to]);
    });
    for (const [o, to] of found) {
      o.position.set(0, 0, 0);
      to.add(o);
    }
    pinned.set(object, found.map(([o]) => o));
  }
  function takeOff(object: THREE.Object3D) {
    for (const o of [object, ...(pinned.get(object) ?? [])]) {
      o.removeFromParent();
      free(o);
    }
    pinned.delete(object);
  }
  let dressing = 0;
  let gone = false;
  let handsFull = false;
  async function dress(next: BearLook) {
    look = next;
    const turn = ++dressing;
    recolour();
    const wanted = SLOTS.map(({ id: slot }) => ({ slot, id: slot === "hold" && reading ? undefined : next.wear[slot] }));
    const loaded = await Promise.all(
      wanted.map(async ({ slot, id }) => {
        if (!id || worn.get(slot)?.id === id) return null;
        // A missing item never stops the rest of the bear from showing.
        return loadModel(`/bear/${id}.glb`).catch(() => null);
      }),
    );
    if (gone || turn !== dressing) return loaded.forEach((o) => o && free(o));
    wanted.forEach(({ slot, id }, i) => {
      const old = worn.get(slot);
      if (old && old.id !== id) {
        takeOff(old.object);
        worn.delete(slot);
      }
      const object = loaded[i];
      if (!id || !object) return;
      const onHead = slot === "hat" || slot === "face";
      if (onHead) object.position.copy(head.position).negate();
      (onHead ? head : body).add(object);
      pin(object);
      worn.set(slot, { id, object });
    });
    // A jacket is thicker than the sweater, so what sits on top of it moves out a little.
    const puffed = { puffer: 1.12, denim: 1.07, varsity: 1.07 }[worn.get("top")?.id ?? ""] ?? 1;
    for (const slot of ["neck", "sticker", "back"] as const) worn.get(slot)?.object.scale.set(1 + (puffed - 1) / 2, 1, puffed);
    const holding = worn.get("hold")?.id;
    handsFull = reading || holding === "buns";
    restL.identity();
    restR.identity();
    if (handsFull) {
      restL.copy(reach(BOTH, -1));
      restR.copy(reach(BOTH, 1));
    } else if (holding) restR.copy(reach(HOLD, 1));
    armL.quaternion.copy(restL);
    armR.quaternion.copy(restR);
    frame();
    render();
  }

  function resize() {
    const size = Math.max(1, Math.round(canvas.clientWidth * Math.min(Math.max(2, devicePixelRatio), 3)));
    renderer.setSize(size, size, false);
    render();
  }
  frame();
  await dress(firstLook);
  await renderer.compileAsync(scene, camera).catch(() => {});
  prepared = true;
  const theme = new MutationObserver(recolour);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let action: gsap.core.Timeline | undefined;
  return {
    dress,
    turn(by) {
      yaw += by;
      render();
    },
    look(x, y) {
      gsap.to(focus, {
        x: x * 0.62,
        y: y * 0.36,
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
        action.to(pose, { tilt: 0.14, lean: 0.04, duration: 0.62, repeat: 1, yoyo: true }, 0);
        if (handsFull) action.to(pose, { nod: 0.2, duration: 0.22, repeat: 3, yoyo: true }, 0);
        else {
          action
            .to(pose, { wave: 1.5, duration: 0.26, ease: "back.out(1.6)" }, 0)
            .to(pose, { wave: 1.1, duration: 0.15, ease: "sine.inOut", repeat: 3, yoyo: true })
            .to(pose, { wave: 0, duration: 0.28, ease: "power2.inOut" });
        }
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
      gone = true;
      theme.disconnect();
      observer.disconnect();
      action?.kill();
      gsap.killTweensOf(focus);
      free(scene);
      renderer.dispose();
      // Gone from the page for good (not React's dev re-run, which reuses this canvas): hand the WebGL
      // context back now. iOS only allows a few and frees them late.
      setTimeout(() => {
        if (!canvas.isConnected) renderer.forceContextLoss();
      });
    },
  };
}
