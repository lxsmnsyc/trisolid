import type { Context } from 'solid-js';
import { createContext } from 'solid-js';
import type { Camera } from 'three';
import type { Size, ThreeState } from './types';

export const ThreeContext: Context<ThreeState> = /* @__PURE__ */ createContext<ThreeState>(
  undefined,
  {
    name: 'trisolid.ThreeContext',
  },
);

/** Sets the camera the canvas renders with. Returns a function that restores the previous one. */
export interface ThreeInternals {
  setDefaultCamera(camera: Camera): () => void;
}

/** `null` outside a `Canvas`. Solid 2.0's `useContext` throws for an `undefined` value. */
export const ThreeInternalsContext: Context<ThreeInternals | null> =
  /* @__PURE__ */ createContext<ThreeInternals | null>(null, {
    name: 'trisolid.ThreeInternalsContext',
  });

/**
 * Size and frame-step hooks for `trisolid/testing`. When provided, `Canvas` uses this size
 * instead of a `ResizeObserver` and pauses its `requestAnimationFrame` loop.
 */
export interface CanvasTestHooks {
  size: Size;
  onReady(step: (delta: number) => void): void;
}

/** `null` outside a test. Solid 2.0's `useContext` throws for an `undefined` value. */
export const CanvasTestContext: Context<CanvasTestHooks | null> =
  /* @__PURE__ */ createContext<CanvasTestHooks | null>(null, {
    name: 'trisolid.CanvasTestContext',
  });

const cameraReplacers = /* @__PURE__ */ new WeakMap<() => void, (camera: Camera) => void>();

/**
 * Records, for the restore step `setDefaultCamera` returned, how to put another camera in the
 * same stack slot. Kept apart from `ThreeInternals` so that interface keeps its shape.
 */
export function registerCameraReplacer(
  restore: () => void,
  replace: (camera: Camera) => void,
): void {
  cameraReplacers.set(restore, replace);
}

/**
 * Puts `camera` in the stack slot of the default camera that `restore` belongs to, so a rebuilt
 * camera does not jump above cameras made default after it. Does nothing once `restore` ran.
 */
export function replaceDefaultCamera(restore: () => void, camera: Camera): void {
  cameraReplacers.get(restore)?.(camera);
}
