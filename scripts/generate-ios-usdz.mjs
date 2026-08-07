import fs from "node:fs/promises";
import * as THREE from "../vendor/three.module.js";
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";
import { createApparatus } from "../js/apparatus.js";

const TARGET_HEIGHT_METERS = 0.48;
const OUTPUT_DIR = new URL("../assets/models/", import.meta.url);

function prepareForExport(configure) {
  const apparatus = createApparatus();
  apparatus.setReducedMotion(true);
  configure(apparatus);
  apparatus.bench.visible = false;
  apparatus.setWaterFlow(false);
  apparatus.root.updateWorldMatrix(true, true);

  const model = apparatus.root.clone(true);
  const scene = new THREE.Scene();
  scene.add(model);
  scene.updateMatrixWorld(true);

  let bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) {
    throw new Error("Não foi possível calcular a altura da montagem para exportação USDZ.");
  }

  model.scale.multiplyScalar(TARGET_HEIGHT_METERS / size.y);
  scene.updateMatrixWorld(true);

  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= bounds.min.y;
  scene.updateMatrixWorld(true);

  return scene;
}

async function exportUSDZ(filename, configure) {
  const scene = prepareForExport(configure);
  const exporter = new USDZExporter();
  const data = await exporter.parseAsync(scene, {
    includeAnchoringProperties: true,
    quickLookCompatible: true,
    maxTextureSize: 512,
    ar: {
      anchoring: { type: "plane" },
      planeAnchoring: { alignment: "horizontal" }
    }
  });

  const outputURL = new URL(filename, OUTPUT_DIR);
  await fs.writeFile(outputURL, Buffer.from(data));
  const stat = await fs.stat(outputURL);
  if (stat.size < 1024) throw new Error(`${filename} foi gerado com tamanho inválido.`);
  console.log(`${filename}: ${(stat.size / 1024 / 1024).toFixed(2)} MB`);
}

await fs.mkdir(OUTPUT_DIR, { recursive: true });

await exportUSDZ("reflux-full.usdz", (apparatus) => {
  apparatus.setFullAssembly();
});

for (let index = 0; index < 6; index += 1) {
  await exportUSDZ(`reflux-step-${index + 1}.usdz`, (apparatus) => {
    apparatus.setAssemblyStep(index, { animate: false, includeBench: false });
  });
}

console.log("USDZ do iPhone gerados com sucesso.");
