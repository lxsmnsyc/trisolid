import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import { Vector3 } from 'three';
import { createSignal, flush } from 'solid-js';
import type { MockInstance } from 'vitest';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js';
import { PerspectiveCamera } from '../../../src/primitives/cameras';
import { Obj } from '../../core/obj';
import { mountWithLoop, stubAnimationFrames } from '../../core/frame-queue';
import type { FrameQueue } from '../../core/frame-queue';
import { cleanup, renderCanvas } from '../../helpers/render-canvas';
import type { OrbitControlsProps } from '../../../src/extras/orbit-controls';
import { OrbitControls, useOrbitControls } from '../../../src/extras/orbit-controls';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('OrbitControls types', () => {
  it('accepts writable fields of OrbitControls as props', () => {
    typecheck(() => <OrbitControls enableDamping dampingFactor={0.1} autoRotate minDistance={2} />);
  });

  it('accepts a tuple, a Vector3 or a number for target', () => {
    typecheck(() => <OrbitControls target={[0, 1, 0]} />);
    typecheck(() => <OrbitControls target={new Vector3(0, 1, 0)} />);
    typecheck(() => <OrbitControls target={0} />);
  });

  it('accepts onChange, onStart and onEnd', () => {
    typecheck(() => (
      <OrbitControls
        onChange={(event: Event) => {
          expectTypeOf(event).toEqualTypeOf<Event>();
        }}
        onStart={(event: Event) => {
          expectTypeOf(event).toEqualTypeOf<Event>();
        }}
        onEnd={(event: Event) => {
          expectTypeOf(event).toEqualTypeOf<Event>();
        }}
      />
    ));
  });

  it('gives the instance to ref', () => {
    typecheck(() => (
      <OrbitControls
        ref={(controls: OrbitControlsImpl) => {
          controls.update();
        }}
      />
    ));
  });

  it('rejects a field of the wrong type', () => {
    // @ts-expect-error enableDamping is a boolean
    typecheck(() => <OrbitControls enableDamping={1} />);
  });

  it('returns an accessor of the instance from useOrbitControls', () => {
    expectTypeOf(useOrbitControls).parameter(0).toEqualTypeOf<OrbitControlsProps>();
    expectTypeOf(useOrbitControls).returns.toEqualTypeOf<Accessor<OrbitControlsImpl | undefined>>();
  });
});

describe('OrbitControls (extras-api v3)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('controls the default camera on the canvas element', () => {
    let controls: OrbitControlsImpl | undefined;
    let elementInRef: unknown;
    const view = renderCanvas(() => (
      <OrbitControls
        ref={(instance: OrbitControlsImpl) => {
          controls = instance;
          elementInRef = instance.domElement;
        }}
      />
    ));
    expect(controls?.object).toBe(view.camera);
    expect(controls?.domElement).toBe(view.state.canvas);
    // `ref` runs after the controls connect.
    expect(elementInRef).toBe(view.state.canvas);
  });

  it('is rebuilt when the default camera changes', () => {
    const instances: OrbitControlsImpl[] = [];
    const dispose = vi.spyOn(OrbitControlsImpl.prototype, 'dispose');
    const [custom, setCustom] = createSignal(false);
    const view = renderCanvas(() => (
      <>
        <OrbitControls
          ref={(instance: OrbitControlsImpl) => {
            instances.push(instance);
          }}
        />
        <PerspectiveCamera makeDefault={custom()} />
      </>
    ));
    expect(instances).toHaveLength(1);
    const first = instances[0];

    setCustom(true);
    flush();
    expect(instances).toHaveLength(2);
    expect(instances[1]?.object).toBe(view.camera);
    expect(instances[1]?.object).not.toBe(first.object);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(dispose.mock.contexts[0]).toBe(first);
  });

  it('binds every writable field of OrbitControls as its own prop', () => {
    let controls: OrbitControlsImpl | undefined;
    const [damping, setDamping] = createSignal(true);
    const [zoom, setZoom] = createSignal(2);
    renderCanvas(() => (
      <OrbitControls
        enableDamping={damping()}
        zoomSpeed={zoom()}
        minDistance={3}
        ref={(instance: OrbitControlsImpl) => {
          controls = instance;
        }}
      />
    ));
    expect(controls?.enableDamping).toBe(true);
    expect(controls?.zoomSpeed).toBe(2);
    expect(controls?.minDistance).toBe(3);

    // Each prop updates alone: the other fields keep their values.
    setZoom(5);
    flush();
    expect(controls?.zoomSpeed).toBe(5);
    expect(controls?.enableDamping).toBe(true);
    setDamping(false);
    flush();
    expect(controls?.enableDamping).toBe(false);
    expect(controls?.zoomSpeed).toBe(5);
  });

  it('target={[0, 1, 0]} sets the controls target', () => {
    let controls: OrbitControlsImpl | undefined;
    const [target, setTarget] = createSignal<[number, number, number]>([0, 1, 0]);
    const view = renderCanvas(() => (
      <OrbitControls
        target={target()}
        ref={(instance: OrbitControlsImpl) => {
          controls = instance;
        }}
      />
    ));
    expect(controls?.target.toArray()).toEqual([0, 1, 0]);
    // update() turns the camera to the target. Looking at y=1 from z=5 tilts it down.
    expect(view.camera.quaternion.x).toBeGreaterThan(0);

    setTarget([2, 0, 0]);
    flush();
    expect(controls?.target.toArray()).toEqual([2, 0, 0]);
    expect(view.camera.quaternion.y).toBeLessThan(0);
  });

  it('calls onChange, onStart and onEnd with the controls events', () => {
    let controls: OrbitControlsImpl | undefined;
    const onChange = vi.fn<(event: Event) => void>();
    const onStart = vi.fn<(event: Event) => void>();
    const onEnd = vi.fn<(event: Event) => void>();
    renderCanvas(() => (
      <OrbitControls
        onChange={onChange}
        onStart={onStart}
        onEnd={onEnd}
        ref={(instance: OrbitControlsImpl) => {
          controls = instance;
        }}
      />
    ));
    onChange.mockClear();

    controls?.dispatchEvent({ type: 'start' });
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();
    controls?.dispatchEvent({ type: 'end' });
    expect(onEnd).toHaveBeenCalledTimes(1);
    controls?.dispatchEvent({ type: 'change' });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({ type: 'change' });
  });

  it('ref gives the OrbitControls instance', () => {
    const ref = vi.fn<(instance: OrbitControlsImpl) => void>();
    renderCanvas(() => <OrbitControls ref={ref} />);
    expect(ref).toHaveBeenCalledTimes(1);
    expect(ref.mock.calls[0]?.[0]).toBeInstanceOf(OrbitControlsImpl);
  });

  it('does not report changes after unmount', () => {
    const onChange = vi.fn<(event: Event) => void>();
    const update = vi.spyOn(OrbitControlsImpl.prototype, 'update');
    const view = renderCanvas(() => <OrbitControls onChange={onChange} />);
    const canvas = view.state.canvas;
    view.unmount();
    onChange.mockClear();
    update.mockClear();

    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    expect(onChange).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('renders nothing and is not part of the scene tree', () => {
    const view = renderCanvas(() => (
      <>
        <Obj />
        <OrbitControls />
      </>
    ));
    expect(view.scene.children).toHaveLength(1);
    expect(view.container.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('disposes the controls when unmounted', () => {
    let controls: OrbitControlsImpl | undefined;
    const dispose = vi.spyOn(OrbitControlsImpl.prototype, 'dispose');
    const view = renderCanvas(() => (
      <OrbitControls
        ref={(instance: OrbitControlsImpl) => {
          controls = instance;
        }}
      />
    ));
    expect(dispose).not.toHaveBeenCalled();
    view.unmount();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(dispose.mock.contexts[0]).toBe(controls);
  });

  it('useOrbitControls(props) returns an accessor of the instance', () => {
    let accessor: (() => OrbitControlsImpl | undefined) | undefined;
    const view = renderCanvas(() => {
      accessor = useOrbitControls({ autoRotate: true });
      return undefined;
    });
    expect(accessor?.()).toBeInstanceOf(OrbitControlsImpl);
    expect(accessor?.()?.object).toBe(view.camera);
    expect(accessor?.()?.autoRotate).toBe(true);
  });
});

describe('OrbitControls in demand mode', () => {
  let frames: FrameQueue;

  beforeEach(() => {
    frames = stubAnimationFrames();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function mountControls(props: OrbitControlsProps): {
    controls: OrbitControlsImpl;
    renders: () => number;
    update: MockInstance<OrbitControlsImpl['update']>;
    dispose: () => void;
  } {
    let controls: OrbitControlsImpl | undefined;
    const update = vi.spyOn(OrbitControlsImpl.prototype, 'update');
    const view = mountWithLoop(
      () => (
        <OrbitControls
          {...props}
          ref={(instance: OrbitControlsImpl) => {
            controls = instance;
          }}
        />
      ),
      { frameloop: 'demand' },
    );
    if (!controls) {
      throw new Error('OrbitControls did not create its instance');
    }
    return {
      controls,
      renders: () => view.renderer.renderCalls.length,
      update,
      dispose: view.dispose,
    };
  }

  it('calls invalidate() on change, so it works with frameloop="demand"', () => {
    const { controls, renders, dispose } = mountControls({});
    frames.run(5);
    const idle = renders();

    // Idle: no change, so no frame is drawn.
    frames.run(5);
    expect(renders()).toBe(idle);

    // A real wheel event moves the camera and emits `change`.
    controls.domElement?.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    frames.run(3);
    expect(renders()).toBeGreaterThan(idle);

    // Back to idle after the frames it asked for.
    frames.run(5);
    const settled = renders();
    frames.run(5);
    expect(renders()).toBe(settled);
    dispose();
  });

  it('requests no frames while idle with damping off, and does not call update()', () => {
    const { renders, update, dispose } = mountControls({});
    frames.run(5);
    update.mockClear();
    const idle = renders();
    frames.run(10);
    expect(renders()).toBe(idle);
    expect(update).not.toHaveBeenCalled();
    dispose();
  });

  it('calls update() each frame only while damping is on', () => {
    const { controls, update, dispose } = mountControls({ enableDamping: true });
    frames.run(5);
    update.mockClear();

    // One frame is pending after a manual invalidate. Damping makes the callback update.
    controls.dispatchEvent({ type: 'change' });
    frames.run(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]?.[0]).toBeGreaterThan(0);

    // With damping off the next pending frame does not call update().
    controls.enableDamping = false;
    update.mockClear();
    controls.dispatchEvent({ type: 'change' });
    frames.run(1);
    expect(update).not.toHaveBeenCalled();
    dispose();
  });

  it('keeps drawing while autoRotate is on, and stops when it is off', () => {
    const { controls, renders, dispose } = mountControls({ autoRotate: true });
    const before = renders();
    frames.run(10);
    // Each update rotates the camera, emits `change` and asks for the next frame.
    expect(renders() - before).toBeGreaterThanOrEqual(8);

    controls.autoRotate = false;
    frames.run(5);
    const settled = renders();
    frames.run(5);
    expect(renders()).toBe(settled);
    dispose();
  });
});
