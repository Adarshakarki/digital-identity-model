/* VIEW CONTROLS: Bridge THREE.js OrbitControls with the custom UI */
export function connectViewControls(controls, camera, initialPosition) {
  const resetButton = document.querySelector("#reset-view");
  const rotateButton = document.querySelector("#auto-rotate");
  const rotateState = document.querySelector("#rotate-state");
  let autoRotate = false;

  /* RESET: Return camera to its starting perspective */
  resetButton.addEventListener("click", () => {
    camera.position.copy(initialPosition);
    controls.target.set(0, 1.35, 0);
    controls.update();
  });

  /* ROTATION: Toggle automatic character orbit */
  rotateButton.addEventListener("click", () => {
    autoRotate = !autoRotate;
    controls.autoRotate = autoRotate;
    rotateState.textContent = autoRotate ? "On" : "Off";
    rotateButton.setAttribute("aria-pressed", String(autoRotate));
  });
}
