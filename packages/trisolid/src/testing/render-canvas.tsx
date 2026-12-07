import type { JSX } from '@solidjs/web';
import type { Camera, Scene } from 'three';
import type { CanvasProps, ThreeState } from '../core/types';
import { throwNotImplemented } from '../not-implemented';
import type { FakeRenderer } from './fake-renderer';

export interface RenderCanvasOptions extends Omit<CanvasProps, 'children' | 'gl'> {
  /** Canvas width in CSS pixels. Default 800. */
  width?: number;
  /** Canvas height in CSS pixels. Default 600. */
  height?: number;
}

export interface CanvasView {
  readonly state: ThreeState;
  readonly scene: Scene;
  readonly camera: Camera;
  readonly renderer: FakeRenderer;
  readonly container: HTMLElement;
  /** Runs the frame loop by hand. Defaults: 1 frame, 1/60 s. */
  advance(frames?: number, delta?: number): void;
  resize(width: number, height: number): void;
  unmount(): void;
}

/** Mounts `scene` in a `Canvas` with a fake renderer and a fixed size. */
export function renderCanvas(
  _scene: () => JSX.Element,
  _options?: RenderCanvasOptions,
): CanvasView {
  return throwNotImplemented('renderCanvas');
}

/** Unmounts every view `renderCanvas` mounted. */
export function cleanup(): void {
  throwNotImplemented('cleanup');
}
