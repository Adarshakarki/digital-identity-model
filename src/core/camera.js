import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/* CAMERA CORE: Set up the perspective and orbit controls */
export function createCamera(container) {
  const camera = new THREE.PerspectiveCamera(
    32,
    container.clientWidth / container.clientHeight,
    0.01,
    1000,
  );
  camera.position.set(0, 1.55, 3.8);

  const controls = new OrbitControls(camera, container);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 0.7;
  controls.maxDistance = 9;
  controls.target.set(0, 1.35, 0);
  controls.update();

  return { camera, controls };
}
