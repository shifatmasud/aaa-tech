import * as THREE from "three";
import { C, createDemo, mat, setSceneLabel, studio } from "./stage";
import type { DemoFactory } from "./host";
import { scenes3d } from "./scenes3d";
import { scenesFeel } from "./scenesFeel";
import { scenesSystems } from "./scenesSystems";
import { scenesPerf } from "./scenesPerf";
import { scenesSpace } from "./scenesSpace";

const registry: Record<string, DemoFactory> = {
  ...scenes3d,
  ...scenesFeel,
  ...scenesSystems,
  ...scenesPerf,
  ...scenesSpace
};

const fallback: DemoFactory = () => {
  const { scene, camera } = studio();
  scene.background = new THREE.Color(C.bg);
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(C.accent));
  cube.position.y = 1;
  scene.add(cube);
  return createDemo(scene, camera, (t) => {
    cube.rotation.y = t;
  });
};

export function sceneFor(id: string): DemoFactory {
  const factory = registry[id] ?? fallback;
  return () => {
    setSceneLabel(id);
    return factory();
  };
}

export const sceneIds = Object.keys(registry);
