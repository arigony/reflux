import * as THREE from "../vendor/three.module.js";
import { createScene } from "./scene.js";
import { createApparatus } from "./apparatus.js?v=20260807-0929";
import { createInteractions } from "./interactions.js";
import { GuidedAssemblyController } from "./assembly.js?v=20260807-0929";
import { createARExperience } from "./ar.js?v=20260807-0929";
import { createQuickLookExperience } from "./quicklook.js?v=20260807-0929";

const FALLBACK_AR_MESSAGE = "Este dispositivo ou navegador não oferece suporte à realidade aumentada. A montagem 3D continua disponível para explorar e montar.";
const MODE_COPY = Object.freeze({
  explore: ["Explorar", "Montagem completa"],
  guided: ["Montagem guiada", "Oito etapas essenciais"],
  ar: ["Realidade aumentada", "Compare com a bancada real"]
});

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

async function loadData() {
  const responses = await Promise.all(["./data/pieces.json", "./data/assembly-steps.json?v=20260807-0929"].map((url) => fetch(url, { cache: "no-store" })));
  const failed = responses.find((response) => !response.ok);
  if (failed) throw new Error(`Falha ao carregar os dados pedagógicos: ${failed.status}`);
  return Promise.all(responses.map((response) => response.json()));
}

async function main() {
  const [pieces, steps] = await loadData();
  const piecesById = new Map(pieces.map((piece) => [piece.id, piece]));
  const guided = new GuidedAssemblyController(steps);
  let currentMode = "explore";
  let exploreView = "complete";
  let selectedPieceId = "flask";
  let reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = $("#scene-canvas");
  const sceneSystem = createScene(canvas, $("#canvas-wrap"));
  const apparatus = createApparatus();
  sceneSystem.scene.add(apparatus.root);
  sceneSystem.addFrameCallback((delta, elapsed) => apparatus.update(delta, elapsed));

  function renderARView({ mode, stepIndex }) {
    const guidedMode = mode === "guided";
    const step = steps[stepIndex];
    $("#ar-step-count").textContent = guidedMode ? `Etapa ${stepIndex + 1} de ${steps.length}` : "Visão geral";
    $("#ar-step-title").textContent = guidedMode ? step.title : "Montagem completa";
    $("#ar-nav-count").textContent = `${stepIndex + 1} / ${steps.length}`;
    $("#ar-step-navigation").hidden = !guidedMode;
    $("[data-ar-action='previous']").disabled = !guidedMode || stepIndex === 0;
    $("[data-ar-action='next']").disabled = !guidedMode || stepIndex === steps.length - 1;
    $("[data-ar-action='guided']").hidden = guidedMode;
    $("[data-ar-action='complete']").hidden = !guidedMode;
  }

  const ar = createARExperience({
    renderer: sceneSystem.renderer,
    scene: sceneSystem.scene,
    apparatus,
    setXRFrameHandler: (handler) => sceneSystem.setXRFrameHandler(handler),
    overlay: $("#ar-overlay"),
    stepCount: steps.length,
    onStatus: (message) => { $("#ar-instruction").textContent = message; },
    onViewChange: renderARView,
    onExit: () => {
      setMode("ar");
      const arModeButton = $("[data-mode='ar']");
      arModeButton.focus();
      $("#ar-panel").scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
    }
  });

  const quickLook = createQuickLookExperience({ stepCount: steps.length });
  let quickLookRequest = { mode: "complete", stepIndex: 0 };

  function normalizeQuickLookRequest(options = {}) {
    return {
      mode: options.mode === "guided" ? "guided" : "complete",
      stepIndex: Math.max(0, Math.min(Number(options.stepIndex) || 0, steps.length - 1))
    };
  }

  function sameQuickLookRequest(first, second) {
    return first.mode === second.mode && first.stepIndex === second.stepIndex;
  }

  async function prepareQuickLook(options = {}) {
    if (!quickLook.supported) return false;

    const request = normalizeQuickLookRequest(options);
    quickLookRequest = request;
    const button = $("#start-ar");
    button.hidden = false;
    button.disabled = true;
    button.textContent = "Preparando RA no iPhone…";
    $("#ar-status-title").textContent = "Preparando RA no iPhone";
    $("#ar-status-message").textContent = request.mode === "guided"
      ? `Gerando a etapa ${request.stepIndex + 1} para o AR Quick Look da Apple.`
      : "Gerando a montagem para o AR Quick Look da Apple.";

    try {
      await quickLook.prepare(request);
      if (!sameQuickLookRequest(request, quickLookRequest)) return true;
      button.disabled = false;
      button.textContent = "Iniciar realidade aumentada";
      $("#ar-status-title").textContent = "RA disponível no iPhone";
      $("#ar-status-message").textContent = "Toque no botão para abrir o AR Quick Look da Apple e posicionar a montagem sobre a bancada real.";
      return true;
    } catch (error) {
      if (sameQuickLookRequest(request, quickLookRequest)) {
        button.disabled = true;
        button.textContent = "RA indisponível neste momento";
        $("#ar-status-title").textContent = "Não foi possível preparar a RA";
        $("#ar-status-message").textContent = "A visualização 3D continua disponível. Verifique a conexão e tente novamente.";
      }
      console.error(error);
      return false;
    }
  }

  function setContextAction(id) {
    const button = $("#context-action");
    const isClamp = id.startsWith("clamp");
    $("#contact-demo").hidden = !isClamp;
    if (isClamp) {
      button.hidden = true;
      return;
    }
    button.hidden = false;
    if (["lab-jack", "mantle"].includes(id)) {
      button.textContent = "Demonstrar afastamento da manta";
      button.dataset.action = "jack";
    } else if (["condenser", "inlet-hose", "outlet-hose", "faucet", "drain"].includes(id)) {
      button.textContent = apparatus.waterFlowEnabled ? "Ocultar fluxo da água" : "Mostrar fluxo da água";
      button.dataset.action = "water";
    } else {
      button.hidden = true;
    }
  }

  function selectPiece(id, { focus = true } = {}) {
    const piece = piecesById.get(id);
    if (!piece) return;
    if (currentMode === "explore" && exploreView === "glassware" && id.startsWith("clamp")) setExploreView("complete");
    selectedPieceId = id;
    apparatus.setSelectedPiece(id);
    $("#piece-name").textContent = piece.name;
    $("#piece-alias").textContent = piece.alternativeName;
    $("#piece-function").textContent = piece.function;
    $("#piece-position").textContent = piece.correctPosition;
    $("#piece-attention").textContent = piece.commonError;
    $$('[data-piece]').forEach((button) => button.classList.toggle("is-active", button.dataset.piece === id || (button.dataset.piece === "clamp-lower" && id.startsWith("clamp"))));
    setContextAction(id);
    if (!focus) return;
    const targets = {
      flask: [new THREE.Vector3(0, 0.25, 0), 3.7],
      condenser: [new THREE.Vector3(0, 1.8, 0), 4.15],
      "clamp-lower": [new THREE.Vector3(-0.35, 1.05, 0), 3.8],
      "clamp-upper": [new THREE.Vector3(-0.35, 1.65, 0), 3.8]
    };
    const [target, distance] = targets[id] ?? [new THREE.Vector3(0, 0.2, 0), 4.6];
    sceneSystem.focus(target, distance);
  }

  createInteractions({ canvas, camera: sceneSystem.camera, apparatus, onSelect: (id) => {
    if (currentMode === "explore") selectPiece(id);
  }});

  function setExploreView(view) {
    exploreView = view;
    apparatus.setExploreView(view);
    $("#stage-title").textContent = view === "complete" ? "Montagem completa" : "Conhecer as vidrarias";
    $$('[data-explore-view]').forEach((button) => {
      const active = button.dataset.exploreView === view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    if (view === "glassware") {
      sceneSystem.setView("glassware");
      selectPiece("flask", { focus: false });
    } else {
      sceneSystem.setView("default");
      selectPiece(selectedPieceId, { focus: false });
    }
  }

  function renderGuidedStep({ animate = true } = {}) {
    const step = guided.current;
    apparatus.setAssemblyStep(guided.index, { animate });
    $("#step-counter").textContent = `Etapa ${guided.index + 1} de ${steps.length}`;
    $("#progress-bar").style.width = `${guided.progress * 100}%`;
    $("#step-title").textContent = step.title;
    $("#step-instruction").textContent = step.instruction;
    $("#step-principle").textContent = step.principle;
    $("#previous-step").disabled = guided.isFirst;
    $("#next-step").disabled = guided.isLast;
    const checks = $("#final-checks");
    checks.replaceChildren();
    checks.hidden = !guided.isLast;
    (step.checks ?? []).forEach((check) => {
      const item = document.createElement("li");
      item.textContent = check;
      checks.append(item);
    });
  }

  function setMode(mode) {
    const modeChanged = mode !== currentMode;
    currentMode = mode;
    const [kicker, title] = MODE_COPY[mode];
    $("#stage-kicker").textContent = kicker;
    $("#stage-title").textContent = title;
    ["explore", "guided", "ar"].forEach((name) => { $(`#${name}-panel`).hidden = name !== mode; });
    $("#explore-tabs").hidden = mode !== "explore";
    $$(".mode-button").forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("is-active", active);
      button.toggleAttribute("aria-current", active);
    });
    if (mode === "explore") setExploreView(exploreView);
    if (mode === "guided") {
      if (modeChanged) guided.reset();
      sceneSystem.setView("default");
      renderGuidedStep();
    }
    if (mode === "ar") {
      apparatus.setFullAssembly();
      sceneSystem.setView("default");
    }
  }

  $$(".mode-button").forEach((button) => button.addEventListener("click", () => {
    const mode = button.dataset.mode;
    setMode(mode);
    if (mode === "ar" && quickLook.supported) prepareQuickLook({ mode: "complete" });
  }));
  $$('[data-explore-view]').forEach((button) => button.addEventListener("click", () => setExploreView(button.dataset.exploreView)));
  $$('[data-piece]').forEach((button) => button.addEventListener("click", () => selectPiece(button.dataset.piece)));
  $$('[data-contact]').forEach((button) => button.addEventListener("click", () => {
    apparatus.setClampContactState(button.dataset.contact);
    $$('[data-contact]').forEach((option) => option.classList.toggle("is-active", option === button));
    sceneSystem.focus(new THREE.Vector3(-0.2, 1.18, 0), 3.7);
  }));

  $("#context-action").addEventListener("click", (event) => {
    if (event.currentTarget.dataset.action === "jack") apparatus.toggleJack();
    if (event.currentTarget.dataset.action === "water") {
      apparatus.setWaterFlow(!apparatus.waterFlowEnabled);
      event.currentTarget.textContent = apparatus.waterFlowEnabled ? "Ocultar fluxo da água" : "Mostrar fluxo da água";
    }
  });
  $("#previous-step").addEventListener("click", () => { guided.previous(); renderGuidedStep({ animate: false }); });
  $("#next-step").addEventListener("click", () => { guided.next(); renderGuidedStep(); });
  $("#view-complete").addEventListener("click", () => { exploreView = "complete"; setMode("explore"); });
  $("#reset-camera").addEventListener("click", () => sceneSystem.setView(currentMode === "explore" && exploreView === "glassware" ? "glassware" : "default"));

  $("#motion-toggle").addEventListener("click", (event) => {
    reducedMotion = !reducedMotion;
    document.body.classList.toggle("reduced-motion", reducedMotion);
    apparatus.setReducedMotion(reducedMotion);
    sceneSystem.setReducedMotion(reducedMotion);
    ar.setReducedMotion(reducedMotion);
    event.currentTarget.setAttribute("aria-pressed", String(reducedMotion));
    event.currentTarget.lastElementChild.textContent = reducedMotion ? "Animações reduzidas" : "Reduzir animações";
  });

  async function startAR(options) {
    try {
      const started = await ar.start(options);
      if (!started) {
        $("#ar-status-title").textContent = "RA indisponível";
        $("#ar-status-message").textContent = FALLBACK_AR_MESSAGE;
      }
    } catch (error) {
      $("#ar-status-title").textContent = "Não foi possível iniciar a RA";
      $("#ar-status-message").textContent = `${FALLBACK_AR_MESSAGE} Verifique também a permissão de câmera.`;
      console.error(error);
    }
  }

  $("#start-ar").addEventListener("click", () => {
    if (quickLook.supported) {
      if (!quickLook.launch(quickLookRequest)) prepareQuickLook(quickLookRequest);
      return;
    }
    startAR({ mode: "complete" });
  });
  $("#view-ar").addEventListener("click", () => {
    const stepIndex = guided.index;
    setMode("ar");
    if (quickLook.supported) {
      prepareQuickLook({ mode: "guided", stepIndex });
      return;
    }
    startAR({ mode: "guided", stepIndex });
  });
  $$('[data-ar-action]').forEach((button) => button.addEventListener("click", async () => {
    const actions = {
      previous: () => ar.previousStep(),
      next: () => ar.nextStep(),
      restore: () => ar.restore(),
      reposition: () => ar.reposition(),
      complete: () => ar.showComplete(),
      guided: () => ar.resumeGuided(),
      exit: () => ar.exit()
    };
    await actions[button.dataset.arAction]?.();
  }));

  document.body.classList.toggle("reduced-motion", reducedMotion);
  apparatus.setReducedMotion(reducedMotion);
  sceneSystem.setReducedMotion(reducedMotion);
  ar.setReducedMotion(reducedMotion);
  $("#motion-toggle").setAttribute("aria-pressed", String(reducedMotion));
  selectPiece("flask", { focus: false });
  setMode("explore");
  renderARView({ mode: "complete", stepIndex: 0 });

  // O 3D principal não deve depender da detecção opcional de RA.
  $("#scene-loading").classList.add("is-hidden");

  if (quickLook.supported) {
    $("#ar-status-title").textContent = "RA disponível no iPhone";
    $("#ar-status-message").textContent = "Preparando o AR Quick Look da Apple para posicionar a montagem sobre a bancada real.";
    $("#start-ar").hidden = false;
    prepareQuickLook({ mode: "complete" });
    return;
  }

  const arSupported = await Promise.race([
    ar.checkSupport(),
    new Promise((resolve) => setTimeout(() => resolve(false), 3000))
  ]);
  $("#ar-status-title").textContent = arSupported ? "RA disponível neste dispositivo" : "Visualização 3D disponível";
  $("#ar-status-message").textContent = arSupported
    ? "Encontre uma superfície horizontal e toque para posicionar a montagem."
    : FALLBACK_AR_MESSAGE;
  $("#start-ar").hidden = !arSupported;
}

main().catch((error) => {
  const loading = $("#scene-loading");
  loading.textContent = "Não foi possível carregar a experiência. Execute-a por um servidor local e tente novamente.";
  loading.classList.remove("is-hidden");
  console.error(error);
});
