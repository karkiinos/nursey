/**
 * Makes public/anatomy/*.glb lighter for phones: fewer triangles and Meshopt compression. Run it once after
 * scripts/build-anatomy.py, never on files it already shrank.
 *
 *   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
 *   node scripts/shrink-anatomy.mjs
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize, meshopt, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
// How far a surface may move. Any looser and the skull gets creases by the temples.
const ERROR = { bones: 0.0005, muscles: 0.001, tissue: 0.001 };
for (const [name, error] of Object.entries(ERROR)) {
  const file = `public/anatomy/${name}.glb`;
  const model = await io.read(file);
  if (model.getRoot().listExtensionsUsed().some((e) => e.extensionName === "EXT_meshopt_compression")) {
    console.log(`${file} is already shrunk`);
    continue;
  }
  await model.transform(
    dequantize(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.5, error }),
    meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 8 }),
  );
  await io.write(file, model);
  console.log(`${file} done`);
}
