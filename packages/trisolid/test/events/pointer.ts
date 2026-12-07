import { Vector3 } from 'three';
import type { Vector3Tuple } from '../../src/core/types';
import type { CanvasView } from '../helpers/render-canvas';

export type ClientPoint = [x: number, y: number];

/** The client position of a world point, through the view's camera. */
export function toClient(view: CanvasView, point: Vector3Tuple): ClientPoint {
  const camera = view.camera;
  camera.updateWorldMatrix(true, false);
  const ndc = new Vector3(...point).project(camera);
  const { width, height } = view.state.size;
  return [((ndc.x + 1) / 2) * width, ((1 - ndc.y) / 2) * height];
}

/**
 * Dispatches a DOM event of `type` on the view's `<canvas>` at a client position. The world
 * matrices are updated first, as a real frame would, since the fake renderer does not.
 */
export function fire(view: CanvasView, type: string, at: ClientPoint): Event {
  view.scene.updateMatrixWorld();
  const init = { bubbles: true, cancelable: true, clientX: at[0], clientY: at[1] };
  let event: Event;
  if (type.startsWith('pointer')) {
    event = new PointerEvent(type, init);
  } else if (type === 'wheel') {
    event = new WheelEvent(type, init);
  } else {
    event = new MouseEvent(type, init);
  }
  view.state.canvas.dispatchEvent(event);
  return event;
}

/** Sends `pointerdown`, `pointerup` and `click`, the down at `from` and the rest at `to`. */
export function click(view: CanvasView, from: ClientPoint, to: ClientPoint = from): void {
  fire(view, 'pointerdown', from);
  fire(view, 'pointerup', to);
  fire(view, 'click', to);
}
