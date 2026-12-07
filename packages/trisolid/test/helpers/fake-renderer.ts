import type { Camera, Object3D } from 'three';
import type { FakeRenderer as PublicFakeRenderer } from '../../src/testing/fake-renderer';
import { createFakeRendererFor } from '../../src/testing/fake-renderer';

export interface RenderCall {
  scene: Object3D;
  camera: Camera;
}

export type SetSizeCall = [width: number, height: number, updateStyle?: boolean];

/**
 * The public `FakeRenderer` from `trisolid/testing`, plus call records. The records and the
 * `canvas` argument of `createFakeRenderer` are test-only: the testing-api contract does not
 * include them.
 */
export interface FakeRenderer extends PublicFakeRenderer {
  /** The scene and camera of each `render` call, in order. */
  readonly renderCalls: readonly RenderCall[];
  /** The arguments of each `setSize` call, in order. */
  readonly setSizeCalls: readonly SetSizeCall[];
  /** The argument of each `setPixelRatio` call, in order. */
  readonly setPixelRatioCalls: readonly number[];
  /** True after `dispose` was called. */
  readonly disposed: boolean;
}

/**
 * Creates the public fake renderer and records every call on top of it. `canvas` becomes its
 * `domElement`. Without it, the renderer creates its own `<canvas>`.
 */
export function createFakeRenderer(canvas?: HTMLCanvasElement): FakeRenderer {
  const base = createFakeRendererFor(canvas);
  const renderCalls: RenderCall[] = [];
  const setSizeCalls: SetSizeCall[] = [];
  const setPixelRatioCalls: number[] = [];
  let disposed = false;

  // Record each call, then run the public implementation.
  const render = base.render.bind(base);
  const setSize = base.setSize.bind(base);
  const setPixelRatio = base.setPixelRatio.bind(base);
  const dispose = base.dispose.bind(base);
  const extras = {
    renderCalls,
    setSizeCalls,
    setPixelRatioCalls,
    get disposed(): boolean {
      return disposed;
    },
    render(scene: Object3D, camera: Camera): void {
      renderCalls.push({ scene, camera });
      render(scene, camera);
    },
    setSize(width: number, height: number, updateStyle?: boolean): void {
      setSizeCalls.push([width, height, updateStyle]);
      setSize(width, height, updateStyle);
    },
    setPixelRatio(value: number): void {
      setPixelRatioCalls.push(value);
      setPixelRatio(value);
    },
    dispose(): void {
      disposed = true;
      dispose();
    },
  };

  // Copy the descriptors, so the `disposed` and `renderCount` getters stay getters.
  Object.defineProperties(base, Object.getOwnPropertyDescriptors(extras));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return base as FakeRenderer;
}
