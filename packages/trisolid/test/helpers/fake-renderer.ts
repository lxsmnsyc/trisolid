import type { Camera, Object3D } from 'three';
import { PCFShadowMap, SRGBColorSpace, Vector2 } from 'three';
import type { FakeRenderer as PublicFakeRenderer } from '../../src/testing/fake-renderer';

export interface RenderCall {
  scene: Object3D;
  camera: Camera;
}

export type SetSizeCall = [width: number, height: number, updateStyle?: boolean];

/**
 * A `WebGLRenderer` look-alike for jsdom. It draws nothing and records what it was asked to do.
 *
 * It extends the public `FakeRenderer` from `trisolid/testing`, so a test that passes with it
 * also passes with the public one. The call records and the `canvas` argument of
 * `createFakeRenderer` are test-only: the testing-api contract does not include them.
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
 * Creates a fake renderer. `canvas` becomes its `domElement`. Without it, the renderer
 * creates its own `<canvas>`.
 */
export function createFakeRenderer(canvas?: HTMLCanvasElement): FakeRenderer {
  const renderCalls: RenderCall[] = [];
  const setSizeCalls: SetSizeCall[] = [];
  const setPixelRatioCalls: number[] = [];
  const size = new Vector2();
  let pixelRatio = 1;
  let disposed = false;

  // Only the members trisolid reads are present. The rest of `WebGLRenderer` is left out.
  const renderer = {
    domElement: canvas ?? document.createElement('canvas'),
    shadowMap: { enabled: false, autoUpdate: true, needsUpdate: false, type: PCFShadowMap },
    outputColorSpace: SRGBColorSpace,
    info: { autoReset: true, reset(): void {} },
    get renderCount(): number {
      return renderCalls.length;
    },
    renderCalls,
    setSizeCalls,
    setPixelRatioCalls,
    get disposed(): boolean {
      return disposed;
    },
    render(scene: Object3D, camera: Camera): void {
      renderCalls.push({ scene, camera });
    },
    setSize(width: number, height: number, updateStyle?: boolean): void {
      setSizeCalls.push([width, height, updateStyle]);
      size.set(width, height);
    },
    getSize(target: Vector2): Vector2 {
      return target.copy(size);
    },
    setPixelRatio(value: number): void {
      setPixelRatioCalls.push(value);
      pixelRatio = value;
    },
    getPixelRatio(): number {
      return pixelRatio;
    },
    setAnimationLoop(): void {},
    dispose(): void {
      disposed = true;
    },
  };

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return renderer as unknown as FakeRenderer;
}
