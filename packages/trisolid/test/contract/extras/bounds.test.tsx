import type { JSX } from '@solidjs/web';
import type { Object3D } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js';
import { describe, expectTypeOf, it } from 'vitest';
import type { BoundsApi, BoundsProps } from '../../../src/extras/bounds';
import { Bounds, useBounds } from '../../../src/extras/bounds';
import { Mesh } from '../../../src/index';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('Bounds types', () => {
  it('takes children and its options', () => {
    typecheck(() => (
      <Bounds fit observe clip margin={1.2}>
        <Mesh />
      </Bounds>
    ));
  });

  it('takes an OrbitControls instance', () => {
    expectTypeOf<BoundsProps['controls']>().toEqualTypeOf<OrbitControlsImpl | undefined>();
  });

  it('rejects a margin that is not a number', () => {
    // @ts-expect-error margin is a number
    typecheck(() => <Bounds margin="1.2" />);
  });

  it('returns refresh and fit from useBounds', () => {
    expectTypeOf(useBounds).returns.toEqualTypeOf<BoundsApi>();
    expectTypeOf<BoundsApi['refresh']>().toEqualTypeOf<(object?: Object3D) => void>();
    expectTypeOf<BoundsApi['fit']>().toEqualTypeOf<() => void>();
  });
});

describe('Bounds (extras-api v3)', () => {
  it.todo('returns a Group that attaches like any child');
  it.todo('on mount moves the default camera so the box of its children fills the view');
  it.todo('margin sets the space around the box, default 1.2');
  it.todo('fit (default on) fits on mount');
  it.todo('observe fits again on resize');
  it.todo("clip sets the camera's near and far to the box");
  it.todo('controls moves the OrbitControls target to the box center');
  it.todo('useBounds() inside it returns { refresh(object?), fit() }');
  it.todo('recomputes when its resolved children change, not on every render');
  it.todo('the move is instant, with no animation in 0.2');
  it.todo('restores the camera position, near, far and the controls target when unmounted');
});
