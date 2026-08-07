import * as THREE from "../vendor/three.module.js";

const HOME_JACK_HEIGHT = 0.36;
const WORK_JACK_HEIGHT = 0.58;
const MIN_JACK_HEIGHT = 0.2;
const MAX_JACK_HEIGHT = 0.62;

const STEP_PIECES = Object.freeze([
  ["bench", "stand"],
  ["bench", "stand", "lab-jack", "mantle"],
  ["bench", "stand", "lab-jack", "mantle", "flask"],
  ["bench", "stand", "lab-jack", "mantle", "flask", "clamp-lower"],
  ["bench", "stand", "lab-jack", "mantle", "flask", "clamp-lower", "condenser"],
  ["bench", "stand", "lab-jack", "mantle", "flask", "clamp-lower", "condenser", "clamp-upper"],
  ["bench", "stand", "lab-jack", "mantle", "flask", "clamp-lower", "condenser", "clamp-upper", "faucet", "inlet-hose"],
  ["bench", "stand", "lab-jack", "mantle", "flask", "clamp-lower", "condenser", "clamp-upper", "faucet", "inlet-hose", "drain", "outlet-hose"]
]);

function mesh(geometry, material, { position, rotation, scale, cast = true, receive = true } = {}) {
  const object = new THREE.Mesh(geometry, material);
  if (position) object.position.set(...position);
  if (rotation) object.rotation.set(...rotation);
  if (scale) object.scale.set(...scale);
  object.castShadow = cast;
  object.receiveShadow = receive;
  return object;
}

function tube(points, radius, material, segments = 48) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  return mesh(new THREE.TubeGeometry(curve, segments, radius, 10, false), material);
}

function rodBetween(start, end, radius, material, segments = 18) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from);
  const object = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), segments), material, {
    position: from.clone().add(to).multiplyScalar(0.5).toArray()
  });
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return object;
}

function tagPiece(group, id, name, labelOffset = [0, 0.5, 0]) {
  group.name = id;
  group.userData.pieceId = id;
  group.userData.pieceName = name;
  group.userData.labelOffset = new THREE.Vector3(...labelOffset);
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.material = Array.isArray(object.material)
      ? object.material.map((material) => material.clone())
      : object.material.clone();
    object.userData.pieceId = id;
  });
  return group;
}

function createMaterials() {
  return {
    bench: new THREE.MeshStandardMaterial({ color: 0xdce2df, roughness: 0.72, metalness: 0.04 }),
    benchEdge: new THREE.MeshStandardMaterial({ color: 0x758b84, roughness: 0.5, metalness: 0.34 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xa9b3b1, roughness: 0.24, metalness: 0.82 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x4b5b58, roughness: 0.3, metalness: 0.74 }),
    black: new THREE.MeshStandardMaterial({ color: 0x17211f, roughness: 0.62 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x26322f, roughness: 0.88 }),
    clampRubber: new THREE.MeshStandardMaterial({ color: 0x183c34, roughness: 0.9 }),
    mantle: new THREE.MeshStandardMaterial({ color: 0x35433f, roughness: 0.96 }),
    mantleRim: new THREE.MeshStandardMaterial({ color: 0x6b7e78, roughness: 0.7, metalness: 0.2 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xd9782b, roughness: 0.54, emissive: 0x3b1100, emissiveIntensity: 0.1 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x158dca, roughness: 0.3, transparent: true, opacity: 0.88 }),
    blueGlass: new THREE.MeshPhysicalMaterial({ color: 0x62c3ec, roughness: 0.12, transmission: 0.38, transparent: true, opacity: 0.58, depthWrite: false }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x168fd0, roughness: 0.14, transmission: 0.24, transparent: true, opacity: 0.3, depthWrite: false }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xc8ebf0,
      roughness: 0.07,
      metalness: 0,
      transmission: 0.74,
      thickness: 0.13,
      transparent: true,
      opacity: 0.64,
      side: THREE.DoubleSide,
      depthWrite: false
    }),
    glassEdge: new THREE.MeshPhysicalMaterial({ color: 0xaedce4, roughness: 0.22, transmission: 0.28, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false }),
    frosted: new THREE.MeshPhysicalMaterial({ color: 0xd3e7e7, roughness: 0.54, transmission: 0.22, transparent: true, opacity: 0.82 }),
    liquid: new THREE.MeshPhysicalMaterial({ color: 0xe6a45d, roughness: 0.22, transmission: 0.22, transparent: true, opacity: 0.7 }),
    greenMarker: new THREE.MeshStandardMaterial({ color: 0x20a375, emissive: 0x0d5d43, emissiveIntensity: 0.75, transparent: true, opacity: 0.88 }),
    redMarker: new THREE.MeshStandardMaterial({ color: 0xd84a4a, emissive: 0x751515, emissiveIntensity: 0.75, transparent: true, opacity: 0.88 })
  };
}

function createBench(materials) {
  const group = new THREE.Group();
  group.add(mesh(new THREE.BoxGeometry(6.4, 0.28, 3.55), materials.bench, { position: [0, -1.76, 0], cast: false }));
  group.add(mesh(new THREE.BoxGeometry(6.48, 0.1, 3.63), materials.benchEdge, { position: [0, -1.94, 0] }));
  for (const x of [-2.7, 2.7]) for (const z of [-1.42, 1.42]) {
    group.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 18), materials.darkSteel, { position: [x, -2.46, z] }));
  }
  return tagPiece(group, "bench", "Bancada aberta", [0, 0.6, -1.45]);
}

function createStand(materials) {
  const group = new THREE.Group();
  group.position.set(-1.45, 0, 0.05);
  const base = mesh(new THREE.BoxGeometry(2.55, 0.16, 1.15), materials.darkSteel, { position: [0.95, -1.58, 0.1] });
  const rod = mesh(new THREE.CylinderGeometry(0.055, 0.065, 3.6, 24), materials.steel, { position: [-0.22, 0.14, 0] });
  const cap = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 24), materials.black, { position: [-0.22, 1.94, 0] });
  group.add(base, rod, cap);
  group.userData.base = base;
  group.userData.rod = rod;
  return tagPiece(group, "stand", "Suporte universal", [-0.25, 1.2, 0]);
}

function createLabJack(materials) {
  const group = new THREE.Group();
  group.position.set(0, -1.52, 0.05);
  const base = mesh(new THREE.BoxGeometry(1.12, 0.12, 0.88), materials.darkSteel, { position: [0, 0.08, 0] });
  const platform = mesh(new THREE.BoxGeometry(1.08, 0.11, 0.86), materials.steel);
  const screw = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.16, 18), materials.steel, { rotation: [0, 0, Math.PI / 2], position: [0, 0.34, 0] });
  const knob = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 22), materials.black, { rotation: [0, 0, Math.PI / 2], position: [0.66, 0.34, 0] });
  const arms = [];
  for (const z of [-0.3, 0.3]) for (const direction of [-1, 1]) {
    const arm = mesh(new THREE.BoxGeometry(0.1, 1, 0.1), materials.steel, { position: [0, 0.3, z] });
    arm.userData.direction = direction;
    arms.push(arm);
    group.add(arm);
  }
  group.add(base, platform, screw, knob);
  group.userData.base = base;
  group.userData.setHeight = (height) => {
    const bounded = THREE.MathUtils.clamp(height, MIN_JACK_HEIGHT, MAX_JACK_HEIGHT);
    platform.position.y = 0.2 + bounded;
    screw.position.y = 0.13 + bounded * 0.48;
    knob.position.y = screw.position.y;
    const horizontal = 0.72;
    const length = Math.hypot(horizontal, bounded);
    const angle = Math.atan2(horizontal, bounded);
    arms.forEach((arm) => {
      arm.position.y = 0.17 + bounded / 2;
      arm.scale.y = length;
      arm.rotation.z = angle * arm.userData.direction;
    });
  };
  group.userData.setHeight(HOME_JACK_HEIGHT);
  return tagPiece(group, "lab-jack", "Macaquinho", [0.55, 0.65, 0]);
}

function createMantle(materials) {
  const group = new THREE.Group();
  const shell = mesh(new THREE.CylinderGeometry(0.65, 0.58, 0.42, 48), materials.mantle);
  const rim = mesh(new THREE.TorusGeometry(0.48, 0.12, 16, 48), materials.mantleRim, { rotation: [Math.PI / 2, 0, 0], position: [0, 0.22, 0] });
  const cavity = mesh(new THREE.SphereGeometry(0.43, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), materials.black, { rotation: [Math.PI, 0, 0], position: [0, 0.21, 0], scale: [1, 0.58, 1], cast: false });
  const indicator = mesh(new THREE.SphereGeometry(0.035, 16, 12), materials.orange, { position: [0.35, -0.08, 0.48] });
  group.add(shell, cavity, rim, indicator);
  return tagPiece(group, "mantle", "Manta de aquecimento", [0.62, 0.45, 0]);
}

function createFlask(materials) {
  const group = new THREE.Group();
  group.position.set(0, -0.04, 0);
  const bulb = mesh(new THREE.SphereGeometry(0.55, 48, 32), materials.glass);
  const liquid = mesh(new THREE.SphereGeometry(0.485, 40, 24, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), materials.liquid, { position: [0, -0.02, 0], cast: false });
  const neck = mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.7, 32, 1, true), materials.glassEdge, { position: [0, 0.65, 0] });
  const joint = mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.28, 32, 1, true), materials.frosted, { position: [0, 1.02, 0] });
  const rim = mesh(new THREE.TorusGeometry(0.18, 0.018, 10, 32), materials.glassEdge, { rotation: [Math.PI / 2, 0, 0], position: [0, 1.16, 0] });
  const stir = mesh(new THREE.CapsuleGeometry(0.045, 0.25, 8, 16), materials.frosted, { rotation: [0, 0, Math.PI / 2], position: [0, -0.42, 0.04] });
  group.add(bulb, liquid, neck, joint, rim, stir);
  group.userData.stirBar = stir;
  return tagPiece(group, "flask", "Balão de fundo redondo de uma boca", [0.62, 0.7, 0]);
}

function createCondenser(materials) {
  const group = new THREE.Group();
  group.position.set(0, 1.75, 0);
  const outer = mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.02, 44, 1, true), materials.glass);
  const outerRims = [-1.01, 1.01].map((y) => mesh(new THREE.TorusGeometry(0.3, 0.018, 10, 36), materials.glassEdge, { rotation: [Math.PI / 2, 0, 0], position: [0, y, 0] }));
  const innerStem = mesh(new THREE.CylinderGeometry(0.068, 0.068, 2.34, 28, 1, true), materials.glassEdge);
  const bulbs = new THREE.Group();
  for (const y of [-0.72, -0.43, -0.14, 0.15, 0.44, 0.73]) {
    bulbs.add(mesh(new THREE.SphereGeometry(0.18, 32, 22), materials.glassEdge, { position: [0, y, 0], scale: [1, 1.28, 1], cast: false }));
  }
  const lowerJoint = mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.32, 30, 1, true), materials.frosted, { position: [0, -1.17, 0] });
  const topTube = mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.35, 28, 1, true), materials.glassEdge, { position: [0, 1.17, 0] });
  const topRim = mesh(new THREE.TorusGeometry(0.115, 0.024, 10, 30), materials.frosted, { rotation: [Math.PI / 2, 0, 0], position: [0, 1.35, 0] });
  const inlet = mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.52, 22), materials.glassEdge, { rotation: [0, 0, Math.PI / 2], position: [0.36, -0.66, 0] });
  const outlet = mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.52, 22), materials.glassEdge, { rotation: [0, 0, Math.PI / 2], position: [-0.36, 0.66, 0] });
  const inletRim = mesh(new THREE.TorusGeometry(0.07, 0.014, 10, 24), materials.glassEdge, { rotation: [0, Math.PI / 2, 0], position: [0.62, -0.66, 0] });
  const outletRim = mesh(new THREE.TorusGeometry(0.07, 0.014, 10, 24), materials.glassEdge, { rotation: [0, Math.PI / 2, 0], position: [-0.62, 0.66, 0] });
  const water = mesh(new THREE.CylinderGeometry(0.255, 0.255, 1.86, 38, 1, true), materials.water, { cast: false });
  water.visible = false;
  const arrows = new THREE.Group();
  const arrowMaterial = materials.blue.clone();
  arrowMaterial.color.setHex(0x058fe2);
  arrowMaterial.opacity = 0.96;
  arrowMaterial.depthTest = false;
  arrowMaterial.depthWrite = false;
  const addFlowArrow = (position, rotation = [0, 0, 0], role = "jacket") => {
    const arrow = mesh(new THREE.ConeGeometry(0.055, 0.16, 18), arrowMaterial.clone(), { position, rotation, cast: false, receive: false });
    arrow.renderOrder = 20;
    arrow.userData.flowRole = role;
    arrows.add(arrow);
  };
  for (let index = 0; index < 5; index += 1) addFlowArrow([0.22, -0.75 + index * 0.36, 0.32]);
  arrows.visible = false;
  group.add(outer, ...outerRims, innerStem, bulbs, lowerJoint, topTube, topRim, inlet, outlet, inletRim, outletRim, water, arrows);
  group.userData.waterJacket = water;
  group.userData.waterArrows = arrows;
  group.userData.bulbs = bulbs;
  group.userData.inlet = inlet;
  group.userData.outlet = outlet;
  return tagPiece(group, "condenser", "Condensador Allihn", [0.62, 0.78, 0]);
}

function createClamp(materials, id, y, upper = false) {
  const group = new THREE.Group();
  group.position.set(-1.67, y, 0.05);
  const muffle = mesh(new THREE.BoxGeometry(0.25, 0.2, 0.32), materials.darkSteel);
  const collar = mesh(new THREE.TorusGeometry(0.09, 0.025, 10, 24), materials.steel, { rotation: [Math.PI / 2, 0, 0] });
  const muffleScrew = rodBetween([-0.08, 0, 0.16], [-0.08, 0, 0.34], 0.035, materials.steel);
  const muffleKnob = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 20), materials.black, { rotation: [Math.PI / 2, 0, 0], position: [-0.08, 0, 0.39] });
  const armEnd = upper ? 1.17 : 1.31;
  const arm = rodBetween([0.08, 0, 0], [armEnd, 0, 0], 0.04, materials.steel);
  const hinge = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 20), materials.darkSteel, { rotation: [Math.PI / 2, 0, 0], position: [armEnd, 0, 0] });
  const jawScrew = rodBetween([armEnd, 0, 0.08], [armEnd, 0, 0.3], 0.028, materials.steel);
  const jawKnob = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 18), materials.black, { rotation: [Math.PI / 2, 0, 0], position: [armEnd, 0, 0.34] });
  const tipX = upper ? 1.4 : 1.57;
  const tipZ = upper ? 0.2 : 0.12;
  const jawA = rodBetween([armEnd, 0.04, -0.14], [tipX, 0.07, -tipZ], 0.045, materials.darkSteel);
  const jawB = rodBetween([armEnd, -0.04, 0.14], [tipX, -0.07, tipZ], 0.045, materials.darkSteel);
  const padA = mesh(new THREE.CapsuleGeometry(0.065, 0.1, 7, 14), materials.clampRubber, { rotation: [Math.PI / 2, 0, 0], position: [tipX, 0.07, -tipZ] });
  const padB = mesh(new THREE.CapsuleGeometry(0.065, 0.1, 7, 14), materials.clampRubber, { rotation: [Math.PI / 2, 0, 0], position: [tipX, -0.07, tipZ] });
  group.add(muffle, collar, muffleScrew, muffleKnob, arm, hinge, jawScrew, jawKnob, jawA, jawB, padA, padB);
  group.userData.rubberPads = [padA, padB];
  group.userData.muffle = muffle;
  return tagPiece(group, id, upper ? "Garra superior do condensador" : "Garra inferior do balão", [0.72, 0.3, 0]);
}

function createHose(materials, id, upper = false) {
  const group = new THREE.Group();
  const points = upper
    ? [[-0.62, 2.41, 0], [-1.18, 2.48, 0.12], [-2.0, 1.35, 0.42], [-2.38, -1.25, 0.75]]
    : [[0.62, 1.09, 0], [1.18, 1.02, 0.12], [1.92, 0.25, 0.42], [2.17, -0.86, 0.78]];
  group.add(tube(points, 0.057, materials.blueGlass, 64));
  group.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 18), materials.blue, { position: points[0], rotation: [0, 0, Math.PI / 2] }));
  return tagPiece(group, id, upper ? "Mangueira de saída para o ralo" : "Mangueira de entrada da torneira", upper ? [-1.4, 0.45, 0] : [1.5, 0.55, 0]);
}

function createFaucet(materials) {
  const group = new THREE.Group();
  group.position.set(2.45, -1.54, 0.78);
  const base = mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.12, 28), materials.darkSteel, { position: [0, 0.06, 0] });
  const column = mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.62, 24), materials.steel, { position: [0, 0.4, 0] });
  const spout = rodBetween([0, 0.7, 0], [-0.28, 0.7, 0], 0.065, materials.steel, 24);
  const connector = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 22), materials.blue, { position: [-0.28, 0.7, 0], rotation: [0, 0, Math.PI / 2] });
  const handle = mesh(new THREE.BoxGeometry(0.34, 0.055, 0.055), materials.blue, { position: [0, 0.77, 0] });
  group.add(base, column, spout, connector, handle);
  return tagPiece(group, "faucet", "Torneira de água", [-0.3, 0.95, 0]);
}

function createDrain(materials) {
  const group = new THREE.Group();
  group.position.set(-2.38, -1.55, 0.75);
  const basin = mesh(new THREE.CylinderGeometry(0.28, 0.1, 0.28, 32, 1, true), materials.darkSteel, { position: [0, 0.17, 0] });
  const rim = mesh(new THREE.TorusGeometry(0.28, 0.035, 12, 32), materials.steel, { rotation: [Math.PI / 2, 0, 0], position: [0, 0.31, 0] });
  const opening = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24), materials.black, { position: [0, 0.03, 0] });
  group.add(basin, rim, opening);
  return tagPiece(group, "drain", "Ralo de descarte", [0.35, 0.55, 0]);
}

function snapshot(object) {
  return { position: object.position.clone(), rotation: object.rotation.clone(), scale: object.scale.clone() };
}

function entryOffsetForPiece(id, offsetIndex = 0) {
  const offsets = {
    stand: [-0.35, 0.12, 0.25],
    "lab-jack": [0, -0.22, 0.24],
    mantle: [0, 0.45, 0],
    flask: [0, 0.72, 0],
    condenser: [0, 0.82, 0],
    "clamp-lower": [-0.72, 0, 0],
    "clamp-upper": [-0.72, 0, 0],
    faucet: [0.6, 0.12, 0.25],
    "inlet-hose": [0.7, 0.16, 0.3],
    drain: [-0.6, 0.12, 0.25],
    "outlet-hose": [-0.7, 0.16, 0.3]
  };
  const offset = offsets[id] ?? [0.45, 0.18, 0.25];
  return new THREE.Vector3(offset[0], offset[1] + offsetIndex * 0.025, offset[2]);
}

export function createApparatus() {
  const materials = createMaterials();
  const root = new THREE.Group();
  root.name = "reflux-apparatus";
  const components = new Map();
  const add = (component) => { components.set(component.userData.pieceId, component); root.add(component); return component; };

  const bench = add(createBench(materials));
  add(createStand(materials));
  const jack = add(createLabJack(materials));
  const mantle = add(createMantle(materials));
  const flask = add(createFlask(materials));
  const condenser = add(createCondenser(materials));
  const clampLower = add(createClamp(materials, "clamp-lower", 0.59, false));
  const clampUpper = add(createClamp(materials, "clamp-upper", 1.75, true));
  const inletHose = add(createHose(materials, "inlet-hose", false));
  const outletHose = add(createHose(materials, "outlet-hose", true));
  add(createFaucet(materials));
  add(createDrain(materials));

  const markers = new THREE.Group();
  markers.name = "clamp-contact-markers";
  const correctMarkers = new THREE.Group();
  correctMarkers.name = "correct-contact-markers";
  correctMarkers.add(
    mesh(new THREE.TorusGeometry(0.205, 0.022, 10, 32), materials.greenMarker, { rotation: [Math.PI / 2, 0, 0], position: [0, 0.59, 0], cast: false }),
    mesh(new THREE.TorusGeometry(0.335, 0.022, 10, 32), materials.greenMarker, { rotation: [Math.PI / 2, 0, 0], position: [0, 1.75, 0], cast: false })
  );
  const incorrectMarkers = new THREE.Group();
  incorrectMarkers.name = "incorrect-contact-markers";
  incorrectMarkers.add(
    mesh(new THREE.TorusGeometry(0.235, 0.024, 10, 32), materials.redMarker, { rotation: [Math.PI / 2, 0, 0], position: [0, 1.0, 0], cast: false }),
    mesh(new THREE.TorusGeometry(0.12, 0.024, 10, 28), materials.redMarker, { rotation: [0, Math.PI / 2, 0], position: [-0.56, 2.41, 0], cast: false })
  );
  correctMarkers.visible = false;
  incorrectMarkers.visible = false;
  markers.add(correctMarkers, incorrectMarkers);
  root.add(markers);

  const openTopMarker = mesh(new THREE.TorusGeometry(0.18, 0.025, 10, 32), materials.greenMarker, { rotation: [Math.PI / 2, 0, 0], position: [0, 3.1, 0], cast: false });
  openTopMarker.name = "open-top-marker";
  openTopMarker.visible = false;
  root.add(openTopMarker);

  const glasswareDisplay = new THREE.Group();
  glasswareDisplay.name = "glassware-display";
  glasswareDisplay.add(
    mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.12, 40), materials.bench, { position: [-0.95, -1.16, 0], cast: false }),
    mesh(new THREE.CylinderGeometry(0.58, 0.64, 0.12, 40), materials.bench, { position: [0.85, -1.16, 0], cast: false })
  );
  glasswareDisplay.visible = false;
  root.add(glasswareDisplay);

  let currentJackHeight = HOME_JACK_HEIGHT;
  let targetJackHeight = HOME_JACK_HEIGHT;
  let waterEnabled = false;
  let waterFill = 0;
  let reducedMotion = false;
  let selectedPiece = null;
  let currentView = "complete";
  const animations = [];
  const highlights = [];

  function clearHighlights() {
    highlights.forEach((highlight) => highlight.materials.forEach(({ material, emissive, intensity }) => {
      material.emissive.copy(emissive);
      material.emissiveIntensity = intensity;
    }));
    highlights.length = 0;
  }

  function highlightComponent(component, duration = 1) {
    const highlightedMaterials = [];
    component.traverse((object) => {
      if (!object.isMesh) return;
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => {
        if (!material?.emissive) return;
        highlightedMaterials.push({ material, emissive: material.emissive.clone(), intensity: material.emissiveIntensity });
        material.emissive.setHex(0x1cc79a);
        material.emissiveIntensity = Math.max(material.emissiveIntensity, 0.68);
      });
    });
    if (highlightedMaterials.length) highlights.push({ materials: highlightedMaterials, elapsed: 0, duration });
  }

  function syncMantleToJack() {
    mantle.position.y = jack.position.y + 0.44 + currentJackHeight;
  }
  syncMantleToJack();
  const home = new Map([...components].map(([id, component]) => [id, snapshot(component)]));

  function restoreTransform(id) {
    const component = components.get(id);
    const transform = home.get(id);
    if (!component || !transform) return;
    component.position.copy(transform.position);
    component.rotation.copy(transform.rotation);
    component.scale.copy(transform.scale);
  }

  function restoreAll() {
    animations.length = 0;
    clearHighlights();
    components.forEach((_component, id) => restoreTransform(id));
    currentJackHeight = HOME_JACK_HEIGHT;
    targetJackHeight = HOME_JACK_HEIGHT;
    jack.userData.setHeight(currentJackHeight);
    syncMantleToJack();
    correctMarkers.visible = false;
    incorrectMarkers.visible = false;
    openTopMarker.visible = false;
    glasswareDisplay.visible = false;
    setWaterFlow(false);
  }

  function setFullAssembly() {
    currentView = "complete";
    restoreAll();
    components.forEach((component) => { component.visible = true; });
  }

  function setExploreView(view = "complete") {
    if (view !== "glassware") {
      setFullAssembly();
      return;
    }
    currentView = "glassware";
    restoreAll();
    components.forEach((component) => { component.visible = false; });
    flask.visible = true;
    condenser.visible = true;
    flask.position.set(-0.95, -0.58, 0);
    condenser.position.set(0.85, 0.14, 0);
    glasswareDisplay.visible = true;
  }

  function setAssemblyStep(index, { animate = true, includeBench = true } = {}) {
    const stepIndex = THREE.MathUtils.clamp(index, 0, STEP_PIECES.length - 1);
    currentView = "guided";
    restoreAll();
    const visible = new Set(STEP_PIECES[stepIndex]);
    if (!includeBench) visible.delete("bench");
    components.forEach((component, id) => { component.visible = visible.has(id); });
    const previousPieces = stepIndex === 0 ? [] : STEP_PIECES[stepIndex - 1];
    const introduced = STEP_PIECES[stepIndex].filter((id) => id !== "bench" && !previousPieces.includes(id));
    if (animate && !reducedMotion) introduced.forEach((id, offsetIndex) => {
      const component = components.get(id);
      if (!component?.visible || id === "bench") return;
      const target = snapshot(component);
      const start = snapshot(component);
      start.position.add(entryOffsetForPiece(id, offsetIndex));
      start.scale.multiplyScalar(0.72);
      component.position.copy(start.position);
      component.scale.copy(start.scale);
      animations.push({
        component,
        start,
        target,
        elapsed: 0,
        delay: offsetIndex * 0.16,
        duration: 0.46 + Math.min(offsetIndex, 2) * 0.06
      });
      highlightComponent(component);
    });
    if (stepIndex >= 7) setWaterFlow(true);
    correctMarkers.visible = stepIndex === 3 || stepIndex === 5 || stepIndex === 7;
    correctMarkers.children[0].visible = stepIndex === 3 || stepIndex === 7;
    correctMarkers.children[1].visible = stepIndex === 5 || stepIndex === 7;
    openTopMarker.visible = stepIndex === 4 || stepIndex === 7;
  }

  function setClampContactState(state = null) {
    if (currentView !== "complete") setFullAssembly();
    restoreTransform("clamp-lower");
    restoreTransform("clamp-upper");
    correctMarkers.visible = state === "correct";
    incorrectMarkers.visible = state === "incorrect";
    if (state === "incorrect") {
      clampLower.position.y += 0.41;
      clampUpper.position.y += 0.66;
    }
  }

  function setSelectedPiece(id) {
    components.forEach((component) => component.traverse((object) => {
      if (!object.isMesh || !object.material?.emissive) return;
      if (object.userData.baseEmissive === undefined) {
        object.userData.baseEmissive = object.material.emissive.getHex();
        object.userData.baseEmissiveIntensity = object.material.emissiveIntensity;
      }
      object.material.emissive.setHex(object.userData.baseEmissive);
      object.material.emissiveIntensity = object.userData.baseEmissiveIntensity;
    }));
    selectedPiece = id;
    components.get(id)?.traverse((object) => {
      if (!object.isMesh || !object.material?.emissive) return;
      object.material.emissive.setHex(0x178b67);
      object.material.emissiveIntensity = 0.28;
    });
  }

  function setJackHeight(height, immediate = false) {
    targetJackHeight = THREE.MathUtils.clamp(height, MIN_JACK_HEIGHT, MAX_JACK_HEIGHT);
    if (immediate || reducedMotion) {
      currentJackHeight = targetJackHeight;
      jack.userData.setHeight(currentJackHeight);
      syncMantleToJack();
    }
    return targetJackHeight;
  }

  function toggleJack() {
    return setJackHeight(targetJackHeight > 0.48 ? MIN_JACK_HEIGHT : WORK_JACK_HEIGHT);
  }

  function setWaterFlow(enabled) {
    waterEnabled = Boolean(enabled);
    condenser.userData.waterArrows.visible = waterEnabled;
    return waterEnabled;
  }

  function update(delta, elapsed) {
    if (Math.abs(currentJackHeight - targetJackHeight) > 0.001) {
      currentJackHeight = reducedMotion ? targetJackHeight : THREE.MathUtils.damp(currentJackHeight, targetJackHeight, 7, delta);
      jack.userData.setHeight(currentJackHeight);
      syncMantleToJack();
    }
    const targetFill = waterEnabled ? 1 : 0;
    waterFill = reducedMotion ? targetFill : THREE.MathUtils.damp(waterFill, targetFill, 4, delta);
    const jacket = condenser.userData.waterJacket;
    jacket.visible = waterFill > 0.01 && condenser.visible;
    jacket.scale.y = Math.max(0.001, waterFill);
    jacket.position.y = -0.93 + 0.93 * waterFill;
    if (waterEnabled) condenser.userData.waterArrows.children.forEach((arrow, index) => {
      arrow.position.y = -0.78 + ((elapsed * 0.42 + index * 0.38) % 1.72);
    });
    for (let index = animations.length - 1; index >= 0; index -= 1) {
      const animation = animations[index];
      animation.elapsed += delta;
      if (animation.elapsed < animation.delay) continue;
      const progress = Math.min(1, (animation.elapsed - animation.delay) / animation.duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      animation.component.position.lerpVectors(animation.start.position, animation.target.position, eased);
      animation.component.scale.lerpVectors(animation.start.scale, animation.target.scale, eased);
      if (progress >= 1) animations.splice(index, 1);
    }
    for (let index = highlights.length - 1; index >= 0; index -= 1) {
      const highlight = highlights[index];
      highlight.elapsed += delta;
      const progress = Math.min(1, highlight.elapsed / highlight.duration);
      highlight.materials.forEach(({ material, emissive, intensity }) => {
        material.emissive.lerpColors(new THREE.Color(0x1cc79a), emissive, progress);
        material.emissiveIntensity = THREE.MathUtils.lerp(Math.max(0.68, intensity), intensity, progress);
      });
      if (progress >= 1) {
        highlight.materials.forEach(({ material, emissive, intensity }) => {
          material.emissive.copy(emissive);
          material.emissiveIntensity = intensity;
        });
        highlights.splice(index, 1);
      }
    }
  }

  function getPieceFromObject(object) {
    let current = object;
    while (current && current !== root) {
      if (current.userData.pieceId && components.has(current.userData.pieceId)) return components.get(current.userData.pieceId);
      current = current.parent;
    }
    return null;
  }

  return {
    root,
    components,
    bench,
    get selectableObjects() { return [...components.values()]; },
    get pieceIds() { return [...components.keys()]; },
    get jackHeight() { return currentJackHeight; },
    get waterFlowEnabled() { return waterEnabled; },
    get currentView() { return currentView; },
    setFullAssembly,
    setExploreView,
    setAssemblyStep,
    setClampContactState,
    setSelectedPiece,
    setJackHeight,
    toggleJack,
    setWaterFlow,
    update,
    getPieceFromObject,
    setReducedMotion(value) { reducedMotion = Boolean(value); }
  };
}
