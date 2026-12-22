// Extra things the bear can wear, modelled in plain Three.js so no Blender is needed.
//
//     node scripts/build-extras.mjs        writes public/bear/{dandelion,twig,paperhat,wings}.glb
//
// Same space as scripts/build-bear.py: +Y up, +Z towards the viewer, HOLD = the raised right paw.
// The commons are meant to look a bit sad. The wings are the top prize. Pictures: public/bear/items.webp, in ITEMS order.
import { writeFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The exporter was written for browsers; this is the one browser class it needs.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
};

const HOLD = new THREE.Vector3(1.0, 1.04, 0.64);
const v = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Collects shapes by colour, so each item is only a few meshes. */
function model() {
  const paints = new Map();
  return {
    add(name, geometry, matrix) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      g.deleteAttribute("uv");
      if (matrix) g.applyMatrix4(matrix);
      paints.set(name, [...(paints.get(name) ?? []), g]);
    },
    async save(id, colours) {
      const root = new THREE.Group();
      for (const [name, parts] of paints) {
        const [color, rough = 0.75, metal = 0, glow = 0] = colours[name];
        const material = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : 0, emissiveIntensity: glow });
        material.name = name;
        root.add(new THREE.Mesh(mergeVertices(mergeGeometries(parts), 1e-3), material));
      }
      const data = await new GLTFExporter().parseAsync(root, { binary: true });
      writeFileSync(new URL(`../public/bear/${id}.glb`, import.meta.url), Buffer.from(data));
      console.log(id, Math.round(data.byteLength / 1024), "KB");
    },
  };
}
const place = (at, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot.map(THREE.MathUtils.degToRad))), v(...scale));
const tube = (points, radius) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 14, radius, 7);
const ball = (n = 12) => new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7));

// ---- Droopy dandelion: it has seen better days ----
{
  const m = model();
  const at = (x, y, z) => HOLD.clone().add(v(x, y, z));
  m.add("Stem", tube([at(0.02, -0.28, 0.19), at(0.0, 0.12, 0.2), at(0.05, 0.42, 0.21), at(0.24, 0.5, 0.24), at(0.34, 0.36, 0.27)], 0.024));
  m.add("Stem", ball(), place(at(-0.1, 0.02, 0.2), [0, 0, 50], [0.13, 0.03, 0.05]));
  const head = at(0.37, 0.27, 0.29);
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < 9; i++) {
      if (ring === 0 && (i === 2 || i === 6)) continue; // lost a couple
      const a = (i / 9) * Math.PI * 2 + ring * 0.35;
      const reach = ring ? 0.1 : 0.16;
      const droop = -0.05 - random() * 0.05;
      m.add(ring ? "Petal" : "Tired", ball(8), place(head.clone().add(v(Math.cos(a) * reach, droop + Math.sin(a) * reach * 0.8, ring * 0.05 + 0.02)), [0, 0, THREE.MathUtils.radToDeg(a)], [0.1, 0.036, 0.026]));
    }
  m.add("Middle", ball(), place(head.clone().add(v(0, -0.07, 0.08)), [0, 0, 0], [0.075, 0.065, 0.05]));
  m.add("Tired", ball(8), place(at(0.5, -0.12, 0.3), [0, 0, 30], [0.08, 0.03, 0.02])); // one on its way down
  await m.save("dandelion", { Stem: ["#7f8f45"], Petal: ["#e0b93a"], Tired: ["#c3a04a"], Middle: ["#9a7426"] });
}

// ---- Just a twig ----
{
  const m = model();
  const at = (x, y, z) => HOLD.clone().add(v(x, y, z + 0.19));
  m.add("Bark", tube([at(0.03, -0.32, 0), at(-0.02, 0.05, 0.01), at(0.05, 0.38, 0), at(0.0, 0.78, 0.02)], 0.032));
  m.add("Bark", tube([at(0.02, 0.25, 0), at(0.16, 0.42, 0.02), at(0.2, 0.62, 0.02)], 0.02));
  m.add("Bark", tube([at(0.03, 0.46, 0), at(-0.12, 0.6, 0.02), at(-0.22, 0.64, 0.02)], 0.016));
  m.add("Leaf", ball(), place(at(0.25, 0.68, 0.03), [0, 0, 35], [0.1, 0.045, 0.018]));
  await m.save("twig", { Bark: ["#84644a", 0.95], Leaf: ["#9aa256"] });
}

// ---- Crumpled paper hat ----
{
  const m = model();
  const hat = new THREE.ConeGeometry(0.62, 0.72, 9, 4, true).toNonIndexed();
  const p = hat.attributes.position;
  const bumps = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(3)).join();
    if (!bumps.has(key)) bumps.set(key, [random() - 0.5, random() - 0.5, random() - 0.5]);
    const [a, b, c] = bumps.get(key);
    p.setXYZ(i, p.getX(i) + a * 0.13, p.getY(i) + b * 0.1, p.getZ(i) * 0.82 + c * 0.13);
  }
  hat.computeVertexNormals();
  const inside = hat.clone();
  for (let i = 0; i < inside.attributes.position.count; i += 3)
    for (const name of ["position", "normal"]) {
      const a = inside.attributes[name];
      const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
      a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1));
      a.setXYZ(i + 1, x, y, z);
    }
  const seat = place(v(0.08, 3.27, 0.04), [-4, 12, -13]);
  m.add("Paper", hat, seat);
  m.add("Paper", inside, seat);
  const tape = new THREE.BoxGeometry(0.24, 0.085, 0.012);
  m.add("Tape", tape, place(v(0.14, 3.17, 0.47), [-30, 8, 24]));
  await m.save("paperhat", { Paper: ["#ece6d6", 1], Tape: ["#c9b98a", 0.5] });
}

// ---- Angel wings: three layers of feathers with gold along the top ----
{
  const m = model();
  /** A feather that hangs from its quill: narrow at the top, widest near the round tip. */
  const feather = (length, width) => {
    const g = new THREE.SphereGeometry(1, 8, 9);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i); // 1 = quill, -1 = tip
      const wide = 0.38 + 0.62 * Math.sin(((1 - y) / 2) ** 0.8 * Math.PI * 0.62);
      p.setXYZ(i, p.getX(i) * width * wide, ((y - 1) / 2) * length, p.getZ(i) * 0.042 + 0.05 * ((1 - y) / 2) ** 2);
    }
    g.computeVertexNormals();
    return g;
  };
  for (const side of [-1, 1]) {
    const bone = new THREE.CatmullRomCurve3([v(0.3, 1.32, -0.6), v(0.62, 1.86, -0.68), v(1.12, 2.3, -0.74), v(1.62, 2.34, -0.76), v(1.86, 2.12, -0.76)]);
    const flip = new THREE.Matrix4().makeScale(side, 1, 1);
    const put = (paint, geometry, matrix) => {
      const g = geometry.clone().toNonIndexed().applyMatrix4(matrix).applyMatrix4(flip);
      if (side < 0) {
        // Mirrored triangles face the wrong way; swap two corners.
        for (const name of ["position", "normal"]) {
          const a = g.attributes[name];
          for (let i = 0; i < a.count; i += 3) {
            const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
            a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1));
            a.setXYZ(i + 1, x, y, z);
          }
        }
      }
      m.add(paint, g);
    };
    // Back to front: long flight feathers, a middle row, then short down.
    for (const [row, count, long, wide, paint] of [[0, 11, 1.28, 0.15, "Feather"], [1, 10, 0.82, 0.135, "Pearl"], [2, 9, 0.46, 0.12, "Feather"]]) {
      for (let i = 0; i < count; i++) {
        const t = (i + 0.4) / count;
        const at = bone.getPoint(t);
        const length = long * (0.62 + 0.5 * Math.sin(t * Math.PI * 0.72));
        const spread = -14 + 58 * t ** 1.5; // hangs near the body, fans out at the tip
        put(paint, feather(length, wide), place(at.add(v(0, 0.03, 0.05 * row)), [0, 0, spread]));
      }
    }
    put("Gold", new THREE.TubeGeometry(bone, 32, 0.062, 10), new THREE.Matrix4().makeTranslation(0, 0.02, 0.13));
    put("Gold", ball(), place(bone.getPoint(1).add(v(0, 0.02, 0.13)), [0, 0, 0], [0.085, 0.085, 0.085]));
    put("Gold", ball(), place(bone.getPoint(0).add(v(0, 0.02, 0.13)), [0, 0, 0], [0.11, 0.11, 0.11]));
  }
  await m.save("wings", { Feather: ["#fffdf6", 0.55, 0, 0.12], Pearl: ["#ffeec4", 0.45, 0, 0.1], Gold: ["#ffc53d", 0.3, 0.3, 0.12] });
}
