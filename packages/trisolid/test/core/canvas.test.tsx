import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { flush } from 'solid-js';
import type * as Three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Canvas } from '../../src/core/canvas';
import { useFrame } from '../../src/core/loop';
import type { CanvasProps, ThreeState } from '../../src/core/types';
import { cleanup, renderCanvas } from '../helpers/render-canvas';
import type { FrameQueue } from './frame-queue';
import { stubAnimationFrames } from './frame-queue';
import { Obj } from './obj';

interface MockRenderer {
  domElement: HTMLCanvasElement;
  shadowMap: { enabled: boolean };
  render: ReturnType<typeof vi.fn>;
  setSize: ReturnType<typeof vi.fn>;
  setPixelRatio: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
}

const created = vi.hoisted(() => [] as MockRenderer[]);

// jsdom has no WebGL, so the renderer `Canvas` creates itself is replaced with a recorder.
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof Three>();
  class WebGLRenderer implements MockRenderer {
    domElement: HTMLCanvasElement;
    shadowMap = { enabled: false };
    render = vi.fn();
    setSize = vi.fn();
    setPixelRatio = vi.fn();
    dispose = vi.fn();

    constructor(parameters: { canvas: HTMLCanvasElement }) {
      this.domElement = parameters.canvas;
      created.push(this);
    }
  }
  return { ...actual, WebGLRenderer };
});

let frames: FrameQueue;
let resizeCallback: ResizeObserverCallback | undefined;
const disconnect = vi.fn();

beforeEach(() => {
  created.length = 0;
  frames = stubAnimationFrames();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }

      observe(): void {
        resizeCallback = this.callback;
      }

      disconnect(): void {
        disconnect(this.callback);
      }
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resizeCallback = undefined;
  disconnect.mockClear();
});

function mount(
  props: Omit<CanvasProps, 'onCreated'> = {},
  container: HTMLElement = document.createElement('div'),
): {
  state: ThreeState;
  dispose: () => void;
} {
  let state: ThreeState | undefined;
  const dispose = render(
    () => (
      <Canvas
        {...props}
        onCreated={(next) => {
          state = next;
        }}
      />
    ),
    container,
  );
  flush();
  if (!state) {
    throw new Error('Canvas did not call onCreated');
  }
  return { state, dispose };
}

function resize(width: number, height: number): void {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const entry = { contentRect: { width, height } } as ResizeObserverEntry;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  resizeCallback?.([entry], {} as ResizeObserver);
  flush();
}

describe('Canvas without test hooks', () => {
  it('creates a renderer on its canvas and disposes it on unmount', () => {
    const { state, dispose } = mount();
    expect(created).toHaveLength(1);
    expect(state.renderer).toBe(created[0]);
    expect(created[0].domElement).toBe(state.canvas);

    dispose();
    expect(created[0].dispose).toHaveBeenCalledTimes(1);
  });

  it('takes its size from a ResizeObserver on the wrapper', () => {
    const { state, dispose } = mount();
    resize(300, 150);
    expect(state.size).toEqual({ width: 300, height: 150 });
    expect(created[0].setSize).toHaveBeenLastCalledWith(300, 150, false);

    dispose();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('reads no box from a wrapper that is not in the document yet', () => {
    const read = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
    const container = document.createElement('div');
    document.body.append(container);
    const { state, dispose } = mount({}, container);
    expect(read).not.toHaveBeenCalled();
    expect(state.size).toEqual({ width: 0, height: 0 });

    resize(200, 100);
    expect(state.size).toEqual({ width: 200, height: 100 });
    dispose();
    container.remove();
  });

  it('renders every requestAnimationFrame tick in always mode', () => {
    const { dispose } = mount();
    frames.run(3);
    expect(created[0].render).toHaveBeenCalledTimes(3);
    dispose();
  });

  it('stops requesting frames in demand mode once the pending frames have rendered', () => {
    const { state, dispose } = mount({ frameloop: 'demand' });
    frames.run(5);
    expect(created[0].render).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);

    state.invalidate();
    frames.run(5);
    expect(created[0].render).toHaveBeenCalledTimes(2);
    dispose();
  });

  it('keeps the loop running after a frame callback throws', () => {
    let throwNext = true;
    function Fragile(): JSX.Element {
      useFrame(() => {
        if (throwNext) {
          throwNext = false;
          throw new Error('frame failed');
        }
      });
      return null;
    }
    let state: ThreeState | undefined;
    const dispose = render(
      () => (
        <Canvas
          onCreated={(next) => {
            state = next;
          }}
        >
          <Fragile />
        </Canvas>
      ),
      document.createElement('div'),
    );
    flush();
    expect(state).toBeDefined();

    expect(() => {
      frames.run(1);
    }).toThrow('frame failed');
    expect(created[0].render).not.toHaveBeenCalled();
    expect(frames.size).toBe(1);

    frames.run(1);
    expect(created[0].render).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('keeps the loop running after the render throws', () => {
    const { dispose } = mount();
    created[0].render.mockImplementationOnce(() => {
      throw new Error('render failed');
    });
    expect(() => {
      frames.run(1);
    }).toThrow('render failed');

    frames.run(2);
    expect(created[0].render).toHaveBeenCalledTimes(3);
    dispose();
  });

  it('stops the loop on unmount', () => {
    const { dispose } = mount();
    frames.run(1);
    dispose();
    expect(frames.size).toBe(0);
    frames.run(3);
    expect(created[0].render).toHaveBeenCalledTimes(1);
  });

  it('advances the timer by the time between frames', () => {
    const { state, dispose } = mount();
    frames.run(1);
    const elapsed = state.timer.getElapsed();
    frames.run(2);
    expect(state.timer.getElapsed() - elapsed).toBeCloseTo(0.032, 6);
    dispose();
  });
});

describe('Canvas with CanvasTestContext', () => {
  it('uses the test size and never requests an animation frame', () => {
    const request = vi.fn(requestAnimationFrame);
    vi.stubGlobal('requestAnimationFrame', request);
    const view = renderCanvas(() => <Obj name="a" />, { width: 320, height: 240 });
    expect(view.state.size).toEqual({ width: 320, height: 240 });
    expect(resizeCallback).toBeUndefined();

    view.advance(2);
    expect(request).not.toHaveBeenCalled();
    expect(view.renderer.renderCount).toBe(2);
  });

  it('runs one frame per step whatever the frameloop', () => {
    for (const frameloop of ['always', 'demand', 'never'] as const) {
      const view = renderCanvas(() => null, { frameloop });
      view.advance(3);
      expect(view.renderer.renderCount).toBe(3);
      view.unmount();
    }
  });

  it('advances the timer by the given delta on each step', () => {
    const view = renderCanvas(() => null);
    view.advance(4, 0.5);
    expect(view.state.timer.getElapsed()).toBeCloseTo(2, 9);
    expect(view.state.timer.getDelta()).toBeCloseTo(0.5, 9);
  });
});
