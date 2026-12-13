/* JOYSTICK COMPONENT: Handle 2D analog input for head movement */
export function createJoystick(element, onChange) {
  const knob = element.querySelector(".joystick-knob");
  let dragging = false;
  let x = 0;
  let y = 0;

  const travel = () => (element.clientWidth - knob.clientWidth) / 2;

  /* POSITION LOGIC: Clamp and translate coordinates to UI movement */
  function setPosition(nx, ny) {
    const length = Math.hypot(nx, ny);

    if (length > 1) {
      nx /= length;
      ny /= length;
    }

    x = nx;
    y = ny;

    knob.style.transform = `translate(${x * travel()}px, ${y * travel()}px)`;
    onChange(x, y);
  }

  /* POINTER HANDLING: Map screen touches/clicks to joystick logic */
  function fromPointer(event) {
    const rect = element.getBoundingClientRect();
    const range = travel();

    setPosition(
      (event.clientX - (rect.left + rect.width / 2)) / range,
      (event.clientY - (rect.top + rect.height / 2)) / range,
    );
  }

  element.addEventListener("pointerdown", (event) => {
    dragging = true;
    element.classList.add("dragging");
    element.setPointerCapture(event.pointerId);
    fromPointer(event);
  });

  element.addEventListener("pointermove", (event) => {
    if (dragging) fromPointer(event);
  });

  const stop = () => {
    dragging = false;
    element.classList.remove("dragging");
  };

  element.addEventListener("pointerup", stop);
  element.addEventListener("pointercancel", stop);

  element.addEventListener("dblclick", () => setPosition(0, 0));

  /* KEYBOARD NAVIGATION: Allow controlling the joystick with arrow keys */
  element.addEventListener("keydown", (event) => {
    const step = 0.15;

    switch (event.key) {
      case "ArrowLeft":
        setPosition(x - step, y);
        break;
      case "ArrowRight":
        setPosition(x + step, y);
        break;
      case "ArrowUp":
        setPosition(x, y - step);
        break;
      case "ArrowDown":
        setPosition(x, y + step);
        break;
      case "Home":
      case "0":
        setPosition(0, 0);
        break;
      default:
        return;
    }

    event.preventDefault();
  });

  /* API: Return reset functionality */
  return { reset: () => setPosition(0, 0) };
}
