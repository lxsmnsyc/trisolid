import fc from 'fast-check';
import type { Group } from 'three';
import { afterEach, describe, it } from 'vitest';
import { Center } from '../../../src/extras/center';
import { BoxGeometry, Mesh } from '../../../src/index';
import { cleanup, renderCanvas } from '../../helpers/render-canvas';

afterEach(cleanup);

// Geometry vertices are float32, so the measured box is exact to about 1e-5.
const EPSILON = 1e-4;

type Side = 'none' | 'low' | 'high';

const axisArbitrary = fc.record({
  position: fc.double({ min: -1000, max: 1000, noNaN: true }),
  size: fc.double({ min: 0.01, max: 100, noNaN: true }),
  // `low` puts the lowest point of the box at 0, `high` the highest point.
  side: fc.constantFrom<Side>('none', 'low', 'high'),
  disabled: fc.boolean(),
});

const transformArbitrary = fc.record({
  position: fc.tuple(
    fc.double({ min: -50, max: 50, noNaN: true }),
    fc.double({ min: -50, max: 50, noNaN: true }),
    fc.double({ min: -50, max: 50, noNaN: true }),
  ),
  scale: fc.tuple(
    fc.double({ min: 0.1, max: 5, noNaN: true }),
    fc.double({ min: 0.1, max: 5, noNaN: true }),
    fc.double({ min: 0.1, max: 5, noNaN: true }),
  ),
  rotation: fc.tuple(
    fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
    fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
    fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
  ),
});

/** Where the box of one axis ends up, in the local space of the `Center`. */
function placeAxis(axis: { position: number; size: number; side: Side; disabled: boolean }): {
  min: number;
  max: number;
} {
  const min = axis.position - axis.size / 2;
  const max = axis.position + axis.size / 2;
  if (axis.disabled) {
    return { min, max };
  }
  if (axis.side === 'low') {
    return { min: 0, max: axis.size };
  }
  if (axis.side === 'high') {
    return { min: -axis.size, max: 0 };
  }
  return { min: -axis.size / 2, max: axis.size / 2 };
}

describe('Center property', () => {
  it('puts the box where the side flags say, on every axis that is not disabled', () => {
    fc.assert(
      fc.property(
        fc.tuple(axisArbitrary, axisArbitrary, axisArbitrary),
        transformArbitrary,
        ([x, y, z], transform) => {
          let outer: Group | undefined;
          try {
            renderCanvas(() => (
              <Center
                ref={(group: Group) => {
                  outer = group;
                }}
                position={transform.position}
                scale={transform.scale}
                rotation={transform.rotation}
                right={x.side === 'low'}
                left={x.side === 'high'}
                top={y.side === 'low'}
                bottom={y.side === 'high'}
                front={z.side === 'low'}
                back={z.side === 'high'}
                disableX={x.disabled}
                disableY={y.disabled}
                disableZ={z.disabled}
              >
                <Mesh position={[x.position, y.position, z.position]}>
                  <BoxGeometry args={[x.size, y.size, z.size]} />
                </Mesh>
              </Center>
            ));
            const inner = outer?.children[0];
            if (!inner) {
              return false;
            }

            // The children sit in the inner group, so its offset moves the box in local space.
            const offsets = [inner.position.x, inner.position.y, inner.position.z];
            const axes = [x, y, z];
            for (const [index, axis] of axes.entries()) {
              const expected = placeAxis(axis);
              const min = axis.position - axis.size / 2 + offsets[index];
              const max = axis.position + axis.size / 2 + offsets[index];
              const tolerance = EPSILON * (1 + Math.abs(axis.position));
              if (
                Math.abs(min - expected.min) > tolerance ||
                Math.abs(max - expected.max) > tolerance
              ) {
                return false;
              }
            }
            return true;
          } finally {
            cleanup();
          }
        },
      ),
      { numRuns: 100 },
    );
  }, 30_000);
});
