import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

export async function loadCharacter(
  scene,
  url = "/models/bruce.glb",
  renderer = null,
) {
  const loader = new GLTFLoader();

  const dracoLoader = new DRACOLoader();

  dracoLoader.setDecoderPath(
    "https://www.gstatic.com/draco/versioned/decoders/1.5.7/",
  );

  loader.setDRACOLoader(dracoLoader);

  try {
    const gltf = await loader.loadAsync(url);
    const character = gltf.scene;
    const maxAnisotropy = renderer
      ? renderer.capabilities.getMaxAnisotropy()
      : 1;
    character.traverse((object) => {
      if (!object.isMesh) return;

      object.frustumCulled = true;

      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];

      materials.forEach((material) => {
        if (!material) return;
        const textureProperties = [
          "map",
          "normalMap",
          "roughnessMap",
          "metalnessMap",
          "aoMap",
          "emissiveMap",
          "alphaMap",
          "lightMap",
          "bumpMap",
          "displacementMap",
        ];

        textureProperties.forEach((property) => {
          const texture = material[property];

          if (texture && texture.isTexture) {
            texture.anisotropy = maxAnisotropy;
            texture.needsUpdate = true;
          }
        });

        material.needsUpdate = true;
      });
      object.castShadow = true;
      object.receiveShadow = true;
    });

    const originalBounds = new THREE.Box3().setFromObject(character);
    const center = originalBounds.getCenter(new THREE.Vector3());
    character.position.x -= center.x;
    character.position.z -= center.z;
    character.position.y -= originalBounds.min.y;

    // Add character to the scene.
    scene.add(character);

    // Calculate final bounds.
    character.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(character);

    console.log("Bruce loaded successfully");
    console.log("Meshes:", countMeshes(character));
    console.log("Animations:", gltf.animations.length);
    console.log("Texture anisotropy:", maxAnisotropy);

    return {
      character,
      gltf,
      bounds,
      animations: gltf.animations,
      mixer: null,
    };
  } catch (error) {
    console.error("Bruce loading error:", error);
    throw error;
  } finally {
    dracoLoader.dispose();
  }
}

// Count model meshes.
function countMeshes(character) {
  let count = 0;

  character.traverse((object) => {
    if (object.isMesh) count++;
  });

  return count;
}
