import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import { Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js';
import { describe, expectTypeOf, it } from 'vitest';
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
  it.todo('controls the default camera on the canvas element');
  it.todo('is rebuilt when the default camera changes');
  it.todo('binds every writable field of OrbitControls as its own prop');
  it.todo('target={[0, 1, 0]} sets the controls target');
  it.todo('calls invalidate() on change, so it works with frameloop="demand"');
  it.todo('calls update() each frame only while damping or auto-rotate is on');
  it.todo('calls onChange, onStart and onEnd with the controls events');
  it.todo('ref gives the OrbitControls instance');
  it.todo('renders nothing and is not part of the scene tree');
  it.todo('disposes the controls when unmounted');
  it.todo('useOrbitControls(props) returns an accessor of the instance');
});
