import type { JSX } from '@solidjs/web';
import type { Object3D } from 'three';
import { describe, expectTypeOf, it } from 'vitest';
import { Html } from '../../../src/extras/html';
import { Mesh } from '../../../src/index';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('Html types', () => {
  it('attaches as a child and takes its options', () => {
    typecheck(() => (
      <Mesh>
        <Html center distanceFactor={10} occlude zIndexRange={[100, 0]} class="label">
          <p>Label</p>
        </Html>
      </Mesh>
    ));
  });

  it('takes Object3D props and a style object', () => {
    typecheck(() => (
      <Html
        position={[0, 1, 0]}
        style={{ color: 'red' }}
        ref={(anchor: Object3D) => {
          expectTypeOf(anchor).toEqualTypeOf<Object3D>();
        }}
      />
    ));
  });

  it('rejects a zIndexRange that is not a pair', () => {
    // @ts-expect-error a [from, to] pair
    typecheck(() => <Html zIndexRange={[1]} />);
  });
});

describe('Html (extras-api v3)', () => {
  it.todo('returns an Object3D anchor that attaches like any child');
  it.todo('renders its children into an overlay element next to the canvas through a portal');
  it.todo("writes the anchor's projected screen position to the overlay transform each frame");
  it.todo('runs the projection in useFrame');
  it.todo('center centers the content on the point');
  it.todo('distanceFactor scales the content with distance');
  it.todo('occlude hides the content when a raycast from the camera hits another object first');
  it.todo('zIndexRange orders overlapping labels by depth');
  it.todo('removes its overlay element when unmounted');
  it.todo('is screen-space only, with no transform mode in 0.2');
});
