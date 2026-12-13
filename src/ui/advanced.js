/* SHAPE GROUPS: Organize character blendshapes into logical categories for the UI */
const GROUPS = [
  [
    "Eyes",
    [
      "eyeBlinkLeft",
      "eyeBlinkRight",
      "eyeLookDownLeft",
      "eyeLookDownRight",
      "eyeLookInLeft",
      "eyeLookInRight",
      "eyeLookOutLeft",
      "eyeLookOutRight",
      "eyeLookUpLeft",
      "eyeLookUpRight",
      "eyeSquintLeft",
      "eyeSquintRight",
      "eyeWideLeft",
      "eyeWideRight",
    ],
  ],
  [
    "Brows",
    [
      "browDownLeft",
      "browDownRight",
      "browInnerUp",
      "browOuterUpLeft",
      "browOuterUpRight",
    ],
  ],
  [
    "Cheeks & nose",
    [
      "cheekPuff",
      "cheekSquintLeft",
      "cheekSquintRight",
      "noseSneerLeft",
      "noseSneerRight",
    ],
  ],
  ["Jaw", ["jawForward", "jawLeft", "jawRight", "jawOpen"]],
  [
    "Mouth",
    [
      "mouthClose",
      "mouthFunnel",
      "mouthPucker",
      "mouthLeft",
      "mouthRight",
      "mouthSmileLeft",
      "mouthSmileRight",
      "mouthFrownLeft",
      "mouthFrownRight",
      "mouthDimpleLeft",
      "mouthDimpleRight",
      "mouthStretchLeft",
      "mouthStretchRight",
      "mouthRollLower",
      "mouthRollUpper",
      "mouthShrugLower",
      "mouthShrugUpper",
      "mouthPressLeft",
      "mouthPressRight",
      "mouthLowerDownLeft",
      "mouthLowerDownRight",
      "mouthUpperUpLeft",
      "mouthUpperUpRight",
    ],
  ],
  ["Tongue", ["tongueOut"]],
];

/* UI BUILDER: Dynamically create sliders for each available blendshape */
export function buildAdvancedPanel(container, availableNames, onChange) {
  const available = new Set(availableNames);
  const used = new Set();
  const rows = [];

  function addGroup(title, names) {
    const present = names.filter((name) => available.has(name));
    if (!present.length) return;

    const group = document.createElement("details");
    group.className = "shape-group";

    const summary = document.createElement("summary");
    summary.textContent = `${title} (${present.length})`;
    group.append(summary);

    for (const name of present) {
      used.add(name);

      const row = document.createElement("label");
      row.className = "shape-row";

      const label = document.createElement("span");
      label.className = "shape-name";
      label.textContent = name;

      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "1";
      slider.step = "0.01";
      slider.value = "0";

      const value = document.createElement("span");
      value.className = "shape-value";
      value.textContent = "0.00";

      slider.addEventListener("input", () => {
        const amount = Number(slider.value);
        value.textContent = amount.toFixed(2);
        onChange(name, amount);
      });

      row.append(label, slider, value);
      group.append(row);
      rows.push({ slider, value });
    }

    container.append(group);
  }

  for (const [title, names] of GROUPS) addGroup(title, names);

  addGroup("Other", [...available].filter((name) => !used.has(name)).sort());

  if (!rows.length) {
    container.textContent = "No blendshapes found on this model.";
  }

  /* API: Return control functions for the panel */
  return {
    reset() {
      for (const { slider, value } of rows) {
        slider.value = "0";
        value.textContent = "0.00";
      }
    },
  };
}
