import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { createStore, flush } from 'solid-js';
import type { Camera, Scene } from 'three';
import { Canvas } from '../../src/core/canvas';
import type { CanvasTestHooks } from '../../src/core/context';
import { CanvasTestContext } from '../../src/core/context';
import type { CanvasProps, Size, ThreeState } from '../../src/core/types';
import type { FakeRenderer } from './fake-renderer';
import { createFakeRenderer } from './fake-renderer';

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
  /** Runs the frame step by hand. Defaults: 1 frame, 1/60 s. */
  advance(frames?: number, delta?: number): void;
  resize(width: number, height: number): void;
  unmount(): void;
}

const mounted = new Set<CanvasView>();

/**
 * Mounts the real `Canvas` with a fake renderer and a fixed size in jsdom, and returns its
 * state. The internal version of `renderCanvas` from `trisolid/testing`, for contract tests.
 */
export function renderCanvas(
  scene: () => JSX.Element,
  options: RenderCanvasOptions = {},
): CanvasView {
  const { width = 800, height = 600, ...canvasProps } = options;

  // The size comes from a store, so `resize` updates the canvas without a `ResizeObserver`.
  const [size, setSize] = createStore<Size>({ width, height });
  let step: ((delta: number) => void) | undefined;
  const hooks: CanvasTestHooks = {
    size,
    onReady(next) {
      step = next;
    },
  };

  // Mount the canvas and keep the renderer and state it creates.
  let renderer: FakeRenderer | undefined;
  let state: ThreeState | undefined;
  const container = document.createElement('div');
  document.body.append(container);
  const dispose = render(
    () => (
      <CanvasTestContext value={hooks}>
        <Canvas
          {...canvasProps}
          gl={(canvas) => {
            renderer = createFakeRenderer(canvas);
            return renderer;
          }}
          onCreated={(created) => {
            state = created;
            canvasProps.onCreated?.(created);
          }}
        >
          {scene()}
        </Canvas>
      </CanvasTestContext>
    ),
    container,
  );
  flush();

  // Fail early when the canvas did not finish mounting.
  if (!state || !renderer) {
    dispose();
    container.remove();
    throw new Error('renderCanvas: Canvas did not create its renderer and state');
  }
  const mountedState = state;
  const mountedRenderer = renderer;

  const view: CanvasView = {
    state: mountedState,
    get scene(): Scene {
      return mountedState.scene;
    },
    get camera(): Camera {
      return mountedState.camera;
    },
    renderer: mountedRenderer,
    container,
    advance(frames = 1, delta = 1 / 60): void {
      if (!step) {
        throw new Error('renderCanvas: Canvas did not pass its frame step to onReady');
      }
      for (let i = 0; i < frames; i++) {
        step(delta);
      }
      flush();
    },
    resize(nextWidth, nextHeight): void {
      setSize((current) => {
        current.width = nextWidth;
        current.height = nextHeight;
      });
      flush();
    },
    unmount(): void {
      dispose();
      container.remove();
      mounted.delete(view);
    },
  };
  mounted.add(view);
  return view;
}

/** Unmounts every view `renderCanvas` mounted. Call it in `afterEach`. */
export function cleanup(): void {
  // Deleting the current entry while iterating a `Set` is safe.
  for (const view of mounted) {
    view.unmount();
  }
}
