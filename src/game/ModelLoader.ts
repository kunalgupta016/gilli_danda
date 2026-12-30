import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export interface ClonedModel {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
}

export function loadGLB(path: string): Promise<GLTF> {
  const existing = cache.get(path);
  if (existing) return existing;
  const promise = new Promise<GLTF>((resolve, reject) => {
    loader.load(
      path,
      (gltf) => resolve(gltf),
      undefined,
      (err) => reject(err)
    );
  });
  cache.set(path, promise);
  return promise;
}

export async function spawnClonedGLB(
  path: string,
  castShadow = true
): Promise<ClonedModel> {
  const gltf = await loadGLB(path);
  const cloned = SkeletonUtils.clone(gltf.scene);
  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = castShadow;
      m.receiveShadow = true;
    }
  });
  const mixer = new THREE.AnimationMixer(cloned);
  return {
    scene: cloned,
    animations: gltf.animations,
    mixer,
  };
}
