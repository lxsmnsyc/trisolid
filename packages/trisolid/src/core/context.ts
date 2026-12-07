import type { Context } from 'solid-js';
import { createContext } from 'solid-js';
import type { Camera, Object3D } from 'three';
import type { Size, ThreeState } from './types';

/** The `Object3D` new children attach to. No default: reading it outside a provider throws. */
export const ParentContext: Context<Object3D> = /* @__PURE__ */ createContext<Object3D>(undefined, {
  name: 'trisolid.ParentContext',
});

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

export const ThreeInternalsContext: Context<ThreeInternals> =
  /* @__PURE__ */ createContext<ThreeInternals>(undefined, {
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
