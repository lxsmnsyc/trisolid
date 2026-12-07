import type { JSX } from '@solidjs/web';
import type { CanvasView as PublicCanvasView, RenderCanvasOptions } from '../../src/testing';
import { mountCanvas } from '../../src/testing/render-canvas';
import type { FakeRenderer } from './fake-renderer';
import { createFakeRenderer } from './fake-renderer';

export { cleanup } from '../../src/testing';
export type { RenderCanvasOptions } from '../../src/testing';

/** The public `CanvasView`, with the recording renderer. */
export type CanvasView = PublicCanvasView<FakeRenderer>;

/**
 * `renderCanvas` from `trisolid/testing`, but its renderer also records calls (`renderCalls`,
 * `setSizeCalls`, `disposed`). For trisolid's own tests.
 */
export function renderCanvas(
  scene: () => JSX.Element,
  options: RenderCanvasOptions = {},
): CanvasView {
  return mountCanvas(scene, options, createFakeRenderer);
}
