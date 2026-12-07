import { flush } from 'solid-js';
import { Vector3 } from 'three';
import type { Vector3Like } from '../core/types';
import { updateWorldMatrices } from './fake-renderer';
import type { CanvasView } from './render-canvas';

/** A world point, or normalized device coordinates in [-1, 1]. */
export type PointerTarget = Vector3Like | { ndc: [x: number, y: number] };
export type PointerEventType =
  | 'pointerdown'
  | 'pointerup'
  | 'pointermove'
  | 'pointerleave'
  | 'click'
  | 'dblclick'
  | 'contextmenu'
  | 'wheel';

/** Turns a target into normalized device coordinates, projecting world points. */
function toNdc(view: CanvasView, at: PointerTarget): [x: number, y: number] {
  if ('ndc' in at) {
    return at.ndc;
  }
  const camera = view.camera;
  camera.updateWorldMatrix(true, false);
  const point = Array.isArray(at) ? new Vector3(...at) : at.clone();
  point.project(camera);
  return [point.x, point.y];
}

/**
 * Dispatches a DOM pointer or mouse event on the view's `<canvas>` at `at`. The event code reads
 * `state.size`, not the element rect, because jsdom reports a zero rect.
 */
export function firePointer(view: CanvasView, type: PointerEventType, at: PointerTarget): void {
  const { width, height } = view.state.size;
  if (width === 0 || height === 0) {
    throw new Error('trisolid: firePointer needs a non-zero canvas size');
  }

  // Update world matrices first, as a rendered frame would.
  updateWorldMatrices(view.scene, view.camera);

  const [x, y] = toNdc(view, at);
  const init = {
    bubbles: true,
    cancelable: true,
    clientX: ((x + 1) / 2) * width,
    clientY: ((1 - y) / 2) * height,
  };

  let event: Event;
  if (type.startsWith('pointer')) {
    event = new PointerEvent(type, init);
  } else if (type === 'wheel') {
    event = new WheelEvent(type, init);
  } else {
    event = new MouseEvent(type, init);
  }
  view.state.canvas.dispatchEvent(event);

  // Solid flushes in a microtask, so flush here to apply the handlers' state changes now.
  flush();
}

/** Sends `pointerdown`, `pointerup` and `click` at one point. */
export function click(view: CanvasView, at: PointerTarget): void {
  firePointer(view, 'pointerdown', at);
  firePointer(view, 'pointerup', at);
  firePointer(view, 'click', at);
}
