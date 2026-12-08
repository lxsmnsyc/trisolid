import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import { createSignal, flush } from 'solid-js';
import { PointerLockControls as PointerLockControlsImpl } from 'three/addons/controls/PointerLockControls.js';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { PerspectiveCamera } from '../../../src/primitives/cameras';
import { Obj } from '../../core/obj';
import { cleanup, renderCanvas } from '../../helpers/render-canvas';
import type { PointerLockControlsProps } from '../../../src/extras/pointer-lock-controls';
import {
  PointerLockControls,
  usePointerLockControls,
} from '../../../src/extras/pointer-lock-controls';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('PointerLockControls types', () => {
  it('accepts writable fields, selector and the lock events', () => {
    typecheck(() => (
      <PointerLockControls
        pointerSpeed={0.5}
        selector="#start"
        onLock={() => undefined}
        onUnlock={() => undefined}
        onChange={() => undefined}
      />
    ));
  });

  it('gives the instance to ref', () => {
    typecheck(() => (
      <PointerLockControls
        ref={(controls: PointerLockControlsImpl) => {
          controls.lock();
        }}
      />
    ));
  });

  it('does not take isLocked, which is read-only state', () => {
    // @ts-expect-error `is` keys are dropped from the props
    typecheck(() => <PointerLockControls isLocked />);
  });

  it('returns an accessor of the instance from usePointerLockControls', () => {
    expectTypeOf(usePointerLockControls).parameter(0).toEqualTypeOf<PointerLockControlsProps>();
    expectTypeOf(usePointerLockControls).returns.toEqualTypeOf<
      Accessor<PointerLockControlsImpl | undefined>
    >();
  });
});

describe('PointerLockControls (extras-api v3)', () => {
  // jsdom has no Pointer Lock API, so the element method is a spy.
  const requestPointerLock = vi.fn();

  function stubPointerLock(): void {
    requestPointerLock.mockClear();
    Object.defineProperty(HTMLElement.prototype, 'requestPointerLock', {
      configurable: true,
      value: requestPointerLock,
    });
  }

  function setLockedElement(element: Element | null): void {
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true,
      get: () => element,
    });
    document.dispatchEvent(new Event('pointerlockchange'));
  }

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(HTMLElement.prototype, 'requestPointerLock');
    Reflect.deleteProperty(document, 'pointerLockElement');
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('a click on the canvas locks the pointer by default', () => {
    stubPointerLock();
    const view = renderCanvas(() => <PointerLockControls />);
    expect(requestPointerLock).not.toHaveBeenCalled();
    view.state.canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
    expect(requestPointerLock.mock.contexts[0]).toBe(view.state.canvas);
  });

  it('selector names the element whose click locks the pointer', () => {
    stubPointerLock();
    const button = document.createElement('button');
    button.id = 'start';
    document.body.append(button);
    const view = renderCanvas(() => <PointerLockControls selector="#start" />);

    // The canvas no longer locks. The selector element does, and it locks the canvas.
    view.state.canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(requestPointerLock).not.toHaveBeenCalled();
    button.click();
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
    expect(requestPointerLock.mock.contexts[0]).toBe(view.state.canvas);
  });

  it('calls onLock, onUnlock and onChange', () => {
    stubPointerLock();
    const onLock = vi.fn<() => void>();
    const onUnlock = vi.fn<() => void>();
    const onChange = vi.fn<() => void>();
    const view = renderCanvas(() => (
      <PointerLockControls onLock={onLock} onUnlock={onUnlock} onChange={onChange} />
    ));

    // The pointer lock change event with the canvas locked is a lock.
    setLockedElement(view.state.canvas);
    expect(onLock).toHaveBeenCalledTimes(1);
    expect(onUnlock).not.toHaveBeenCalled();

    // Mouse movement while locked turns the camera and emits `change`.
    document.dispatchEvent(new MouseEvent('mousemove'));
    Object.defineProperty(MouseEvent.prototype, 'movementX', { configurable: true, value: 10 });
    document.dispatchEvent(new MouseEvent('mousemove'));
    Reflect.deleteProperty(MouseEvent.prototype, 'movementX');
    expect(onChange).toHaveBeenCalled();

    setLockedElement(null);
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it('ref runs after the controls connect to the canvas', () => {
    let elementInRef: unknown;
    const view = renderCanvas(() => (
      <PointerLockControls
        ref={(instance: PointerLockControlsImpl) => {
          elementInRef = instance.domElement;
        }}
      />
    ));
    expect(elementInRef).toBe(view.state.canvas);
  });

  it('warns and locks nothing when the selector matches no element', () => {
    stubPointerLock();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const view = renderCanvas(() => <PointerLockControls selector="#missing" />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('trisolid: PointerLockControls'));
    view.state.canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(requestPointerLock).not.toHaveBeenCalled();
  });

  it('warns instead of throwing on an invalid selector', () => {
    stubPointerLock();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const view = renderCanvas(() => <PointerLockControls selector="##" />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not a valid selector'));
    view.state.canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(requestPointerLock).not.toHaveBeenCalled();
  });

  it('moves the click target when the selector changes', () => {
    stubPointerLock();
    const first = document.createElement('button');
    first.id = 'first';
    const second = document.createElement('button');
    second.id = 'second';
    document.body.append(first, second);
    const [selector, setSelector] = createSignal('#first');
    renderCanvas(() => <PointerLockControls selector={selector()} />);

    first.click();
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
    setSelector('#second');
    flush();
    requestPointerLock.mockClear();
    first.click();
    expect(requestPointerLock).not.toHaveBeenCalled();
    second.click();
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
  });

  it('ref gives the PointerLockControls instance', () => {
    const ref = vi.fn<(instance: PointerLockControlsImpl) => void>();
    const view = renderCanvas(() => <PointerLockControls pointerSpeed={0.5} ref={ref} />);
    expect(ref).toHaveBeenCalledTimes(1);
    const controls: unknown = ref.mock.calls[0]?.[0];
    expect(controls).toBeInstanceOf(PointerLockControlsImpl);
    expect(controls).toMatchObject({ pointerSpeed: 0.5, object: view.camera });
  });

  it('is rebuilt when the default camera changes', () => {
    const instances: PointerLockControlsImpl[] = [];
    const dispose = vi.spyOn(PointerLockControlsImpl.prototype, 'dispose');
    const [custom, setCustom] = createSignal(false);
    const view = renderCanvas(() => (
      <>
        <PointerLockControls
          ref={(instance: PointerLockControlsImpl) => {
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
    expect(first.object).not.toBe(view.camera);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(dispose.mock.contexts[0]).toBe(first);
  });

  it('locks through the rebuilt controls after a camera change', () => {
    stubPointerLock();
    const [custom, setCustom] = createSignal(false);
    const view = renderCanvas(() => (
      <>
        <PointerLockControls />
        <PerspectiveCamera makeDefault={custom()} />
      </>
    ));
    setCustom(true);
    flush();

    // One click locks once, so the old click listener is gone.
    view.state.canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
  });

  it('renders nothing and is not part of the scene tree', () => {
    const view = renderCanvas(() => (
      <>
        <Obj />
        <PointerLockControls />
      </>
    ));
    expect(view.scene.children).toHaveLength(1);
    expect(view.container.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('disposes the controls when unmounted', () => {
    stubPointerLock();
    const dispose = vi.spyOn(PointerLockControlsImpl.prototype, 'dispose');
    const onLock = vi.fn<() => void>();
    const view = renderCanvas(() => <PointerLockControls onLock={onLock} />);
    const canvas = view.state.canvas;
    expect(dispose).not.toHaveBeenCalled();
    view.unmount();
    expect(dispose).toHaveBeenCalledTimes(1);

    // The click listener and the document listeners are gone.
    canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(requestPointerLock).not.toHaveBeenCalled();
    setLockedElement(canvas);
    expect(onLock).not.toHaveBeenCalled();
  });

  it('usePointerLockControls(props) returns an accessor of the instance', () => {
    let accessor: (() => PointerLockControlsImpl | undefined) | undefined;
    const view = renderCanvas(() => {
      accessor = usePointerLockControls({ pointerSpeed: 2 });
      return undefined;
    });
    expect(accessor?.()).toBeInstanceOf(PointerLockControlsImpl);
    expect(accessor?.()?.object).toBe(view.camera);
    expect(accessor?.()?.pointerSpeed).toBe(2);
  });
});
