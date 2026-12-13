import * as THREE from "three";
import { mount } from "./vendor/viewer.js";
import {
  collectCharacterRig,
  clearMorphs,
  getHeadWorldPosition,
  getMorphNames,
  resetCharacter,
  setAnimation,
  setBlinking,
  setExpression,
  setHeadPosition,
  setManualMorph,
  startAnimation,
  stopAnimation,
  toggleBlinking,
  toggleScan,
} from "./animation.js";
import { buildAdvancedPanel } from "./ui/advanced.js";
import { createJoystick } from "./ui/joystick.js";

/* SETUP: Define constants and grab DOM elements */
const BACKGROUND = 0x2b2e35;

const stage = document.getElementById("stage");
const loading = document.getElementById("loading");

const menuButton = document.getElementById("menuButton");
const controlPanel = document.getElementById("controlPanel");

/* STATE: Keep track of viewer instances and view status */
let viewer = null;
let advanced = null;
let joystick = null;

let fullView = null;
let faceView = null;
let onFace = false;
let flight = 0;

/* MENU: Manage the sidebar UI visibility */
function setMenu(open) {
  controlPanel.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

menuButton.addEventListener("click", () => {
  setMenu(!controlPanel.classList.contains("open"));
});

/* INPUT: Hook up the joystick and button controls to character functions */
joystick = createJoystick(document.getElementById("joystick"), setHeadPosition);

document.querySelectorAll("[data-animation]").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.animation === "blink") toggleBlinking();
    else toggleScan();
  });
});

document.querySelectorAll("[data-expression]").forEach((button) => {
  button.addEventListener("click", () =>
    setExpression(button.dataset.expression),
  );
});

document.getElementById("resetButton").addEventListener("click", () => {
  resetCharacter();
  joystick.reset();
  advanced?.reset();
});

/* CAMERA: Calculate how to frame the character within the view */
function frameFullCharacter({ camera, controls, gltf }) {
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const height = Math.max(size.y, 0.1);
  const width = Math.max(size.x, 0.1);
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const aspect = Math.max(stage.clientWidth / stage.clientHeight, 0.1);

  const distanceForHeight = height / (2 * Math.tan(fov / 2));
  const distanceForWidth = width / (2 * Math.tan(fov / 2) * aspect);

  const distance = Math.max(distanceForHeight, distanceForWidth) * 1.18;

  controls.target.copy(center);
  camera.position.set(center.x, center.y, center.z + distance + size.z * 0.15);

  camera.near = Math.max(distance / 1000, 0.01);
  camera.far = distance * 20;
  camera.updateProjectionMatrix();

  controls.minDistance = distance * 0.08;
  controls.maxDistance = distance * 4;
  controls.zoomToCursor = true;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.update();

  fullView = {
    position: camera.position.clone(),
    target: center.clone(),
    top: box.max.y,
  };
}

const FACE_VIEW_HEIGHT = 2.6;
const FACE_VIEW_SHIFT = -0.1;

/* VIEWPORT: Define specific camera angles for focusing on the face */
function buildFaceView() {
  const head = getHeadWorldPosition(new THREE.Vector3());
  if (!head || !fullView) return null;

  const { camera } = viewer;
  const headSize = Math.max(fullView.top - head.y, 0.05);

  const target = head.clone();
  target.y += headSize * FACE_VIEW_SHIFT;

  const visibleHeight = headSize * FACE_VIEW_HEIGHT;
  const distance =
    visibleHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));

  const position = target.clone();
  position.z += distance;

  return { position, target };
}

/* ANIMATION: Smoothly transition the camera between different views */
function flyTo(view) {
  const { camera, controls } = viewer;
  const fromPosition = camera.position.clone();
  const fromTarget = controls.target.clone();
  const start = performance.now();
  const duration = 700;

  cancelAnimationFrame(flight);

  const step = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const k = t * t * (3 - 2 * t);

    camera.position.lerpVectors(fromPosition, view.position, k);
    controls.target.lerpVectors(fromTarget, view.target, k);
    controls.update();

    if (t < 1) flight = requestAnimationFrame(step);
  };

  flight = requestAnimationFrame(step);
}

function toggleFaceView() {
  if (!faceView) return;

  onFace = !onFace;
  flyTo(onFace ? faceView : fullView);
}

/* KEYBOARD: Handle shortcuts for navigation and UI */
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMenu(false);

  const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
  if (plain && event.key.toLowerCase() === "f") toggleFaceView();
});

/* LIFECYCLE: Initialize the viewer, load the model, and start the animation loop */
async function startViewer() {
  try {
    viewer = await mount(stage, {
      glbUrl: `${import.meta.env.BASE_URL}models/bruce.glb`,
      mappingUrl: `${import.meta.env.BASE_URL}materials/mh_materials.json`,
      characterId: "bruce",
      autoRotate: false,
      interactive: false,
      background: BACKGROUND,
    });

    viewer.controls.enableRotate = true;
    viewer.controls.enableZoom = true;
    viewer.controls.addEventListener("start", () =>
      cancelAnimationFrame(flight),
    );

    frameFullCharacter(viewer);
    collectCharacterRig(viewer.gltf);
    faceView = buildFaceView();

    advanced = buildAdvancedPanel(
      document.getElementById("advancedBody"),
      getMorphNames(),
      setManualMorph,
    );

    clearMorphs();
    setExpression("neutral");
    setAnimation("idle");
    setBlinking(true);

    loading.classList.add("hidden");

    startAnimation();
  } catch (error) {
    console.error("Could not initialize viewer:", error);

    loading.innerHTML =
      "<p>Could not load the model. Check the browser console.</p>";
  }
}

startViewer();

window.addEventListener("beforeunload", stopAnimation);
