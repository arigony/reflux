import * as THREE from "../vendor/three.module.js";
import { createApparatus } from "./apparatus.js";

const USDZ_EXPORTER_URL = "https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/exporters/USDZExporter.js";
const TARGET_HEIGHT_METERS = 0.48;
const PREVIEW_PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function quickLookRelSupported() {
  const anchor = document.createElement("a");
  return Boolean(anchor.relList?.supports?.("ar"));
}

function requestKey({ mode = "complete", stepIndex = 0 } = {}) {
  return mode === "guided" ? `guided:${stepIndex}` : "complete";
}

function buildExportScene({ mode = "complete", stepIndex = 0, stepCount = 6 } = {}) {
  const apparatus = createApparatus();
  apparatus.setReducedMotion(true);

  if (mode === "guided") {
    const safeIndex = Math.max(0, Math.min(Number(stepIndex) || 0, stepCount - 1));
    apparatus.setAssemblyStep(safeIndex, { animate: false, includeBench: false });
  } else {
    apparatus.setFullAssembly();
  }

  apparatus.bench.visible = false;
  apparatus.root.updateWorldMatrix(true, true);

  const model = apparatus.root.clone(true);
  const scene = new THREE.Scene();
  scene.add(model);
  scene.updateMatrixWorld(true);

  let bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) {
    throw new Error("Não foi possível calcular a escala da montagem para o Quick Look.");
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

export function createQuickLookExperience({ stepCount = 6 } = {}) {
  const supported = isIOSDevice();
  const ready = new Map();
  const pending = new Map();
  let exporterPromise = null;
  let launchAnchor = null;

  function getLaunchAnchor() {
    if (launchAnchor) return launchAnchor;
    launchAnchor = document.createElement("a");
    launchAnchor.setAttribute("aria-hidden", "true");
    launchAnchor.tabIndex = -1;
    launchAnchor.style.position = "fixed";
    launchAnchor.style.width = "1px";
    launchAnchor.style.height = "1px";
    launchAnchor.style.opacity = "0";
    launchAnchor.style.pointerEvents = "none";
    launchAnchor.style.left = "-9999px";
    const image = document.createElement("img");
    image.alt = "";
    image.src = PREVIEW_PIXEL;
    launchAnchor.append(image);
    document.body.append(launchAnchor);
    return launchAnchor;
  }

  async function loadExporter() {
    if (!exporterPromise) {
      exporterPromise = import(USDZ_EXPORTER_URL).then((module) => module.USDZExporter);
    }
    return exporterPromise;
  }

  async function prepare(options = {}) {
    if (!supported) return false;
    const key = requestKey(options);
    if (ready.has(key)) return true;
    if (pending.has(key)) return pending.get(key);

    const task = (async () => {
      const USDZExporter = await loadExporter();
      const scene = buildExportScene({ ...options, stepCount });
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
      const blob = new Blob([data], { type: "model/vnd.usdz+zip" });
      const url = URL.createObjectURL(blob);
      ready.set(key, { url, blob });
      pending.delete(key);
      return true;
    })().catch((error) => {
      pending.delete(key);
      throw error;
    });

    pending.set(key, task);
    return task;
  }

  function isPrepared(options = {}) {
    return ready.has(requestKey(options));
  }

  function launch(options = {}) {
    const item = ready.get(requestKey(options));
    if (!item) return false;

    const anchor = getLaunchAnchor();
    anchor.href = item.url;
    if (quickLookRelSupported()) {
      anchor.rel = "ar";
    } else {
      anchor.removeAttribute("rel");
    }
    anchor.click();
    return true;
  }

  function dispose() {
    ready.forEach(({ url }) => URL.revokeObjectURL(url));
    ready.clear();
    pending.clear();
    launchAnchor?.remove();
    launchAnchor = null;
  }

  return { supported, prepare, isPrepared, launch, dispose };
}
