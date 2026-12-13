/* STATE: Animation frames and modes */
import * as THREE from "three";

let animationFrame = 0;
let lastFrame = 0;

let animationMode = "idle";
let expressionMode = "neutral";
let scanAmount = 0;

/* BLINK STATE */
let blinkEnabled = true;
let blinkStart = -1;
let nextBlinkAt = 0;

/* HEAD STATE */
const headTarget = { yaw: 0, pitch: 0 };
const headCurrent = { yaw: 0, pitch: 0 };

/* RIG STATE */
const bones = [];
const morphTargets = new Map();
const morphNames = new Set();
const manualMorphs = new Map();
const expressionLevel = new Map();

/* TUNING: Movement limits and timings */

const MAX_YAW = 0.6;
const MAX_PITCH_UP = 0.35;
const MAX_PITCH_DOWN = 0.4;

/* BLINK TIMING (ms) */
const BLINK_CLOSE = 90;
const BLINK_OPEN = 160;

const EXPRESSION_SPEED = 6;

/* LIFT BROWS DURING BLINK */
const BROW_COMPENSATION = {
  browInnerUp: 0.3,
  browOuterUpLeft: 0.4,
  browOuterUpRight: 0.4,
};

/* BREATHING (rad/s) */
const BREATH_RATE = 1.5;
const BREATH_AMOUNT = { spine_02: 0.01, spine_03: 0.014, spine_04: 0.01 };

/* SCAN LOOP SETTINGS */
const SCAN_SPEED = 0.9;
const SCAN_YAW = 0.34;
const SCAN_PITCH = 0.2;
const SCAN_GAZE = 0.45;

/* HIERARCHY ORDER */
const BONE_ORDER = [
  "spine_02",
  "spine_03",
  "spine_04",
  "neck_01",
  "neck_02",
  "head",
];

/* PER-BONE WEIGHTS */
const BONE_WEIGHT = {
  spine_02: 0.12,
  spine_03: 0.12,
  spine_04: 0.12,
  neck_01: 0.25,
  neck_02: 0.55,
  head: 1,
};

/* PRESET EXPRESSIONS */
const expressions = {
  neutral: {},

  smile: {
    mouthSmileLeft: 0.75,
    mouthSmileRight: 0.75,
    cheekSquintLeft: 0.18,
    cheekSquintRight: 0.18,
  },

  angry: {
    browDownLeft: 0.7,
    browDownRight: 0.7,
    eyeSquintLeft: 0.25,
    eyeSquintRight: 0.25,
    mouthFrownLeft: 0.2,
    mouthFrownRight: 0.2,
  },

  sad: {
    browInnerUp: 0.65,
    mouthFrownLeft: 0.65,
    mouthFrownRight: 0.65,
  },

  surprised: {
    browInnerUp: 0.45,
    eyeWideLeft: 0.85,
    eyeWideRight: 0.85,
    jawOpen: 0.4,
  },
};

/* GAZE DIRECTION STORAGE */
const gazeShapes = {
  eyeLookOutLeft: 0,
  eyeLookInLeft: 0,
  eyeLookInRight: 0,
  eyeLookOutRight: 0,
  eyeLookUpLeft: 0,
  eyeLookUpRight: 0,
  eyeLookDownLeft: 0,
  eyeLookDownRight: 0,
};

/* MATH UTILS */
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);

const qYaw = new THREE.Quaternion();
const qPitch = new THREE.Quaternion();
const qDelta = new THREE.Quaternion();
const qPart = new THREE.Quaternion();
const qBreath = new THREE.Quaternion();
const qDesired = new THREE.Quaternion();
const qParent = new THREE.Quaternion();
const qIdentity = new THREE.Quaternion();

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/* RIG LOOKUP: Store bone and mesh references */

function isInside(object, ancestor) {
  for (let node = object.parent; node; node = node.parent) {
    if (node === ancestor) return true;
  }
  return false;
}

export function collectCharacterRig(gltf) {
  const boneMap = new Map();
  const looseMeshes = [];

  gltf.scene.updateMatrixWorld(true);

  gltf.scene.traverse((object) => {
    /* PARENT UN-SKINNED MESHES TO HEAD */
    if (object.isMesh && !object.isSkinnedMesh) {
      looseMeshes.push(object);
    }

    /* FIND SPINE AND HEAD BONES */
    if (object.isBone) {
      const match = object.name.match(
        /^(head|neck_01|neck_02|spine_02|spine_03|spine_04)(?:_\d+)?$/i,
      );

      if (match) {
        const name = match[1].toLowerCase();

        if (!boneMap.has(name)) boneMap.set(name, []);

        boneMap.get(name).push({
          bone: object,
          restWorld: object.getWorldQuaternion(new THREE.Quaternion()),
        });
      }
    }

    /* FIND BLENDSHAPE TARGETS */
    if (
      object.isMesh &&
      object.morphTargetDictionary &&
      object.morphTargetInfluences
    ) {
      const influences = object.morphTargetInfluences;

      for (const [name, index] of Object.entries(
        object.morphTargetDictionary,
      )) {
        if (!morphTargets.has(name)) morphTargets.set(name, []);

        morphTargets.get(name).push({ influences, index });
        morphNames.add(name);
      }
    }
  });

  /* MAP BONES TO ORDERED LIST */
  for (const name of BONE_ORDER) {
    for (const entry of boneMap.get(name) || []) {
      bones.push({ ...entry, name });
    }
  }

  /* ATTACH HAIR/BEARD TO HEAD BONE */
  const headBone = boneMap.get("head")?.[0]?.bone;
  if (headBone) {
    for (const mesh of looseMeshes) {
      if (!isInside(mesh, headBone)) headBone.attach(mesh);
    }
  }
}

export function getHeadWorldPosition(target) {
  const head = bones.find((b) => b.name === "head");
  return head ? head.bone.getWorldPosition(target) : null;
}

export function getMorphNames() {
  return [...morphNames];
}

/* MORPHS: Control facial blendshapes */

function setMorph(name, value) {
  const entries = morphTargets.get(name);
  if (!entries) return;

  const amount = clamp(value, 0, 1);

  for (const entry of entries) {
    entry.influences[entry.index] = amount;
  }
}

export function clearMorphs() {
  for (const entries of morphTargets.values()) {
    for (const entry of entries) {
      entry.influences[entry.index] = 0;
    }
  }
}

export function setManualMorph(name, value) {
  if (value > 0) manualMorphs.set(name, value);
  else manualMorphs.delete(name);
}

/* CONTROLS: Update target states */

export function setHeadPosition(x, y) {
  headTarget.yaw = clamp(x, -1, 1) * MAX_YAW;
  headTarget.pitch = clamp(y, -1, 1) * (y < 0 ? MAX_PITCH_UP : MAX_PITCH_DOWN);
}

export function setExpression(name) {
  if (!expressions[name]) return;
  if (name === expressionMode && name !== "neutral") name = "neutral";
  expressionMode = name;

  document.querySelectorAll("[data-expression]").forEach((button) => {
    button.classList.toggle("active", button.dataset.expression === name);
  });
}

export function setAnimation(name) {
  if (name !== "idle" && name !== "scan") return;
  animationMode = name;

  document
    .querySelectorAll('[data-animation]:not([data-animation="blink"])')
    .forEach((button) => {
      button.classList.toggle("active", button.dataset.animation === name);
    });
}

export function toggleScan() {
  setAnimation(animationMode === "scan" ? "idle" : "scan");
}

export function setBlinking(on) {
  blinkEnabled = on;
  blinkStart = -1;
  nextBlinkAt = performance.now() + 400;

  document
    .querySelector('[data-animation="blink"]')
    ?.classList.toggle("active", on);
}

export function toggleBlinking() {
  setBlinking(!blinkEnabled);
}

export function resetCharacter() {
  headTarget.yaw = 0;
  headTarget.pitch = 0;
  headCurrent.yaw = 0;
  headCurrent.pitch = 0;
  manualMorphs.clear();
  expressionLevel.clear();
  setAnimation("idle");
  setBlinking(true);
  setExpression("neutral");
  clearMorphs();
}

/* FACE: Procedural eye and expression logic */

function updateBlink(now) {
  if (!blinkEnabled) return 0;

  if (blinkStart < 0) {
    if (now < nextBlinkAt) return 0;
    blinkStart = now;
  }

  const elapsed = now - blinkStart;
  let amount;

  /* CALCULATE SMOOTH BLINK CURVE */
  if (elapsed < BLINK_CLOSE) {
    amount = elapsed / BLINK_CLOSE;
  } else if (elapsed < BLINK_CLOSE + BLINK_OPEN) {
    amount = 1 - (elapsed - BLINK_CLOSE) / BLINK_OPEN;
  } else {
    blinkStart = -1;
    nextBlinkAt =
      now + (Math.random() < 0.2 ? 120 : 2200 + Math.random() * 3300);
    return 0;
  }

  return amount * amount * (3 - 2 * amount);
}

function setGaze(gazeX, gazeY) {
  gazeShapes.eyeLookOutLeft = Math.max(0, gazeX);
  gazeShapes.eyeLookInRight = Math.max(0, gazeX);
  gazeShapes.eyeLookInLeft = Math.max(0, -gazeX);
  gazeShapes.eyeLookOutRight = Math.max(0, -gazeX);
  gazeShapes.eyeLookUpLeft = Math.max(0, gazeY);
  gazeShapes.eyeLookUpRight = Math.max(0, gazeY);
  gazeShapes.eyeLookDownLeft = Math.max(0, -gazeY);
  gazeShapes.eyeLookDownRight = Math.max(0, -gazeY);
}

function updateFace(delta, blink, gazeX, gazeY) {
  const expression = expressions[expressionMode] || {};
  const ease = 1 - Math.exp(-delta * EXPRESSION_SPEED);

  setGaze(gazeX, gazeY);

  /* INTERPOLATE EVERY MORPH TARGET */
  for (const name of morphNames) {
    const target = expression[name] || 0;
    const current = expressionLevel.get(name) ?? 0;
    const eased = current + (target - current) * ease;
    expressionLevel.set(name, eased);

    let value = Math.max(eased, gazeShapes[name] || 0);

    /* APPLY BLINK OVERRIDE */
    if (name === "eyeBlinkLeft" || name === "eyeBlinkRight") {
      value = Math.max(value, blink);
    }

    value += blink * (BROW_COMPENSATION[name] || 0);

    /* UI SLIDER OVERRIDE */
    if (manualMorphs.has(name)) value = manualMorphs.get(name);

    setMorph(name, value);
  }
}

/* POSE: Bone-level skeletal manipulation */

function poseBody(yaw, pitch, breath) {
  qYaw.setFromAxisAngle(AXIS_Y, yaw);
  qPitch.setFromAxisAngle(AXIS_X, pitch);
  qDelta.copy(qYaw).multiply(qPitch);

  /* UPDATE SPINE AND HEAD HIERARCHY */
  for (const entry of bones) {
    const parent = entry.bone.parent;
    if (!parent) continue;

    qPart.copy(qIdentity).slerp(qDelta, BONE_WEIGHT[entry.name]);

    /* ADD BREATHING SWAY */
    const breathAmount = BREATH_AMOUNT[entry.name];
    if (breathAmount) {
      qBreath.setFromAxisAngle(AXIS_X, breath * breathAmount);
      qPart.premultiply(qBreath);
    }

    qDesired.copy(qPart).multiply(entry.restWorld);
    parent.getWorldQuaternion(qParent).invert();

    entry.bone.quaternion.copy(qParent).multiply(qDesired);
    entry.bone.updateMatrixWorld(true);
  }
}

/* LOOP: Frame update logic */

function animate(now) {
  animationFrame = requestAnimationFrame(animate);

  const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0;
  lastFrame = now;

  const time = now / 1000;
  const smoothing = 1 - Math.exp(-delta * 7);

  /* SMOOTH HEAD INPUT */
  headCurrent.yaw += (headTarget.yaw - headCurrent.yaw) * smoothing;
  headCurrent.pitch += (headTarget.pitch - headCurrent.pitch) * smoothing;

  /* EASE SCAN MODE ON/OFF */
  const scanTarget = animationMode === "scan" ? 1 : 0;
  scanAmount += (scanTarget - scanAmount) * (1 - Math.exp(-delta * 2.5));

  /* IDLE SWAY */
  const idle = 1 - scanAmount;
  let yaw =
    idle *
    (Math.sin(time * 0.55) * 0.025 + Math.sin(time * 0.23 + 1.3) * 0.015);
  let pitch =
    idle * (Math.sin(time * 0.7) * 0.012 + Math.sin(time * 0.31) * 0.008);

  /* SCAN LOOP MOVEMENT */
  const phase = time * SCAN_SPEED;
  yaw += scanAmount * Math.cos(phase) * SCAN_YAW;
  pitch += scanAmount * Math.sin(phase) * SCAN_PITCH;

  /* GAZE LOGIC (EYES LEAD THE HEAD) */
  const lead = phase + 0.5;
  const gazeX =
    scanAmount * Math.cos(lead) * SCAN_GAZE +
    idle * Math.sin(time * 0.9) * 0.06;
  const gazeY =
    scanAmount * -Math.sin(lead) * SCAN_GAZE +
    idle * Math.sin(time * 0.6) * 0.04;

  const breath = Math.sin(time * BREATH_RATE);

  /* APPLY POSE AND FACE UPDATES */
  poseBody(
    headCurrent.yaw + yaw,
    headCurrent.pitch + pitch + breath * 0.004,
    breath,
  );

  updateFace(delta, updateBlink(now), gazeX, gazeY);
}

export function startAnimation() {
  lastFrame = 0;
  nextBlinkAt = performance.now() + 800;
  animationFrame = requestAnimationFrame(animate);
}

export function stopAnimation() {
  cancelAnimationFrame(animationFrame);
}
