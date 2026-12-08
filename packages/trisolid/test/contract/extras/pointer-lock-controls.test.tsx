import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import type { PointerLockControls as PointerLockControlsImpl } from 'three/addons/controls/PointerLockControls.js';
import { describe, expectTypeOf, it } from 'vitest';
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
  it.todo('a click on the canvas locks the pointer by default');
  it.todo('selector names the element whose click locks the pointer');
  it.todo('calls onLock, onUnlock and onChange');
  it.todo('ref gives the PointerLockControls instance');
  it.todo('is rebuilt when the default camera changes');
  it.todo('renders nothing and is not part of the scene tree');
  it.todo('disposes the controls when unmounted');
  it.todo('usePointerLockControls(props) returns an accessor of the instance');
});
