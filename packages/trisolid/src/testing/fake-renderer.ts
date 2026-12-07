import type { Camera, Object3D, WebGLRenderer } from 'three';
import { PCFShadowMap, SRGBColorSpace, Vector2 } from 'three';

/** A `WebGLRenderer` look-alike with no GL context, for tests in jsdom. */
export interface FakeRenderer extends WebGLRenderer {
  /** How many frames `render` drew. */
  readonly renderCount: number;
}

/**
 * Updates world matrices the way `WebGLRenderer.render` does, and honors the same opt-outs. The
 * event code reads these matrices, so a scene with `matrixWorldAutoUpdate` off stays stale.
 */
export function updateWorldMatrices(scene: Object3D, camera: Camera): void {
  if (scene.matrixWorldAutoUpdate) {
    scene.updateMatrixWorld();
  }
  if (camera.parent === null && camera.matrixWorldAutoUpdate) {
    camera.updateMatrixWorld();
  }
}

/**
 * Builds a fake renderer around `canvas`, or around a new `<canvas>`. `renderCanvas` passes the
 * canvas `Canvas` created, so `domElement` is the element the events listen on.
 */
export function createFakeRendererFor(canvas?: HTMLCanvasElement): FakeRenderer {
  let renderCount = 0;
  let pixelRatio = 1;
  const size = new Vector2();

  // Only the members trisolid reads are present. The rest of `WebGLRenderer` is left out.
  const renderer = {
    domElement: canvas ?? document.createElement('canvas'),
    shadowMap: { enabled: false, autoUpdate: true, needsUpdate: false, type: PCFShadowMap },
    outputColorSpace: SRGBColorSpace,
    info: { autoReset: true, reset(): void {} },
    get renderCount(): number {
      return renderCount;
    },
    render(scene: Object3D, camera: Camera): void {
      updateWorldMatrices(scene, camera);
      renderCount += 1;
    },
    setSize(width: number, height: number): void {
      size.set(width, height);
    },
    getSize(target: Vector2): Vector2 {
      return target.copy(size);
    },
    setPixelRatio(value: number): void {
      pixelRatio = value;
    },
    getPixelRatio(): number {
      return pixelRatio;
    },
    setAnimationLoop(): void {},
    dispose(): void {},
  };

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return renderer as unknown as FakeRenderer;
}

/** A renderer that draws nothing and counts `render` calls. */
export function createFakeRenderer(): FakeRenderer {
  return createFakeRendererFor();
}
