import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

test("the guided experience defines exactly eight ordered steps", () => {
  const steps = JSON.parse(read("data/assembly-steps.json"));
  assert.equal(steps.length, 8);
  assert.deepEqual(steps.map((step) => step.id), [0, 1, 2, 3, 4, 5, 6, 7]);
});

test("the iPhone page uses direct static Quick Look links", () => {
  const html = read("index.html");
  const app = read("js/app.js");
  const quickLook = read("js/quicklook.js");

  assert.match(html, /id="quicklook-step-grid"/);
  assert.match(app, /steps\.forEach\(\(step, stepIndex\)/);
  assert.match(quickLook, /reflux-step-\$\{safeIndex \+ 1\}\.usdz/);
  assert.match(quickLook, /link\.href = modelURL\(safeIndex\)/);
  assert.match(quickLook, /link\.append\(image\)/);
  assert.doesNotMatch(quickLook, /Blob|createObjectURL|jsdelivr|USDZExporter/);
});

test("all eight static USDZ models are present and valid archives", () => {
  const modelDirectory = path.join(ROOT, "assets", "models");
  const names = fs.readdirSync(modelDirectory).filter((name) => name.endsWith(".usdz")).sort();
  const expected = Array.from({ length: 8 }, (_, index) => `reflux-step-${index + 1}.usdz`);
  assert.deepEqual(names, expected);

  let previousSize = 0;
  for (const name of names) {
    const data = fs.readFileSync(path.join(modelDirectory, name));
    assert.equal(data.subarray(0, 2).toString("ascii"), "PK", `${name} must be a ZIP-based USDZ archive`);
    assert.ok(data.length > 1024, `${name} must contain model data`);
    assert.ok(data.length > previousSize, `${name} should add geometry from the next assembly step`);
    previousSize = data.length;
  }
});

test("the generator exports eight models at the intended laboratory scale", () => {
  const generator = read("scripts/generate-ios-usdz.mjs");
  assert.match(generator, /const TARGET_HEIGHT_METERS = 0\.48/);
  assert.match(generator, /const STEP_COUNT = 8/);
  assert.match(generator, /includeBench: false/);
  assert.match(generator, /anchoring: \{ type: "plane" \}/);
  assert.match(generator, /alignment: "horizontal"/);
});
