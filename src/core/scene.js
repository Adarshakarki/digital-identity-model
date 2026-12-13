import * as THREE from "three";

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#202a38");
  scene.add(new THREE.HemisphereLight(0xdce8ff, 0x38404d, 2.1));

  const key = new THREE.DirectionalLight(0xffe8d2, 3.0);
  key.position.set(4, 7, 5);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x9dbbff, 1.35);
  fill.position.set(-5, 3, -4);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffffff, 1.7);
  rim.position.set(0, 5, -6);
  scene.add(rim);
  return scene;
}
