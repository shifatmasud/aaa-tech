import type RAPIER_NS from "@dimforge/rapier3d-compat";

export type RapierModule = typeof RAPIER_NS;

let readyMod: RapierModule | null = null;
const waiters: Array<(mod: RapierModule) => void> = [];

/**
 * Lazy-load and initialize Rapier3D WASM in a separate code-split chunk
 * (same @dimforge/rapier3d-compat v0.21.0 engine wrapped by Three.js RapierPhysics).
 */
export const rapierReady: Promise<RapierModule> = import("@dimforge/rapier3d-compat").then(async (mod) => {
  const RAPIER = (mod.default ?? mod) as RapierModule;
  await RAPIER.init();
  readyMod = RAPIER;
  while (waiters.length) {
    const cb = waiters.shift();
    try {
      cb?.(RAPIER);
    } catch {
      // ignore callbacks from disposed demos
    }
  }
  return RAPIER;
});

/** Synchronous getter once Rapier3D WASM has finished initializing. */
export function getRapier(): RapierModule | null {
  return readyMod;
}

/** Run callback immediately if Rapier is ready, or once WASM finishes loading. */
export function onRapierReady(cb: (mod: RapierModule) => void): () => void {
  if (readyMod) {
    cb(readyMod);
    return () => {};
  }
  waiters.push(cb);
  return () => {
    const idx = waiters.indexOf(cb);
    if (idx >= 0) waiters.splice(idx, 1);
  };
}
