import type { JSX } from '@solidjs/web';
import type { Box3, Group } from 'three';
import { describe, expectTypeOf, it } from 'vitest';
import type { CenterHandle } from '../../../src/extras/center';
import { Center } from '../../../src/extras/center';
import { BoxGeometry, Mesh } from '../../../src/index';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('Center types', () => {
  it('takes children, the side flags and the axis flags', () => {
    typecheck(() => (
      <Center
        top
        left
        front
        disableY
        onCentered={(box: Box3) => {
          expectTypeOf(box).toEqualTypeOf<Box3>();
        }}
      >
        <Mesh>
          <BoxGeometry />
        </Mesh>
      </Center>
    ));
  });

  it('gives the Group to ref and the recenter handle to handle', () => {
    typecheck(() => (
      <Center
        ref={(group: Group) => {
          expectTypeOf(group).toEqualTypeOf<Group>();
        }}
        handle={(handle: CenterHandle) => {
          handle.recenter();
        }}
      />
    ));
  });

  it('rejects an unknown prop', () => {
    // @ts-expect-error no such prop
    typecheck(() => <Center middle />);
  });
});

describe('Center (extras-api v3)', () => {
  it.todo('returns a Group that attaches like any child');
  it.todo('after its children sync, offsets an inner group so their bounding box is centered');
  it.todo('top, bottom, left, right, front and back align to that side instead');
  it.todo('disableX, disableY and disableZ skip an axis');
  it.todo('measures again when the resolved children change, not on every render');
  it.todo('calls onCentered with the box');
  it.todo('removes its inner group and the offset when unmounted');
  it.todo(
    'handle exposes recenter() for changes it cannot see, such as a geometry edited in place',
  );
});
