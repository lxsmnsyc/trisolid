import type { JSX } from '@solidjs/web';
import { createSignal, flush } from 'solid-js';
import type { BoxGeometry as BoxGeometryImpl, Group } from 'three';
import { Box3, Object3D as Object3DImpl, Vector3 } from 'three';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { CenterHandle } from '../../../src/extras/center';
import { Center } from '../../../src/extras/center';
import { BoxGeometry, Group as GroupComponent, Mesh } from '../../../src/index';
import { cleanup, renderCanvas } from '../../helpers/render-canvas';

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

afterEach(cleanup);

/** The box of `object` in world space, with matrices refreshed. */
function measure(object: Group): Box3 {
  object.updateWorldMatrix(true, true);
  return new Box3().setFromObject(object);
}

/** Mounts a `Center` around a 2x4x6 box whose middle is at (3, 4, 5). */
function mountOffsetBox(props: Record<string, boolean> = {}): { outer: Group; box: Box3 } {
  let outer: Group | undefined;
  renderCanvas(() => (
    <Center
      ref={(group: Group) => {
        outer = group;
      }}
      {...props}
    >
      <Mesh position={[3, 4, 5]}>
        <BoxGeometry args={[2, 4, 6]} />
      </Mesh>
    </Center>
  ));
  if (!outer) {
    throw new Error('Center did not return its group');
  }
  return { outer, box: measure(outer) };
}

describe('Center (extras-api v3)', () => {
  it('returns a Group that attaches like any child', () => {
    const view = renderCanvas(() => (
      <Center name="centered">
        <Mesh>
          <BoxGeometry />
        </Mesh>
      </Center>
    ));
    const [group] = view.scene.children;
    expect(group.type).toBe('Group');
    expect(group.name).toBe('centered');
    expect(group.children).toHaveLength(1);
  });

  it('after its children sync, offsets an inner group so their bounding box is centered', () => {
    const { outer, box } = mountOffsetBox();
    expect(box.getCenter(new Vector3()).toArray()).toEqual([0, 0, 0]);
    expect(box.getSize(new Vector3()).toArray()).toEqual([2, 4, 6]);
    expect(outer.children[0].position.toArray()).toEqual([-3, -4, -5]);
  });

  it('top, bottom, left, right, front and back align to that side instead', () => {
    // Each side flag puts the box next to the origin, on the named side.
    const top = mountOffsetBox({ top: true }).box;
    expect(top.min.y).toBeCloseTo(0);
    expect(top.getCenter(new Vector3()).x).toBeCloseTo(0);
    cleanup();

    const bottom = mountOffsetBox({ bottom: true }).box;
    expect(bottom.max.y).toBeCloseTo(0);
    cleanup();

    const left = mountOffsetBox({ left: true }).box;
    expect(left.max.x).toBeCloseTo(0);
    cleanup();

    const right = mountOffsetBox({ right: true }).box;
    expect(right.min.x).toBeCloseTo(0);
    cleanup();

    const front = mountOffsetBox({ front: true }).box;
    expect(front.min.z).toBeCloseTo(0);
    cleanup();

    const back = mountOffsetBox({ back: true }).box;
    expect(back.max.z).toBeCloseTo(0);
    expect(back.getCenter(new Vector3()).y).toBeCloseTo(0);
  });

  it('disableX, disableY and disableZ skip an axis', () => {
    const { outer, box } = mountOffsetBox({ disableX: true, disableZ: true });
    expect(outer.children[0].position.toArray()).toEqual([0, -4, 0]);
    expect(box.getCenter(new Vector3()).toArray()).toEqual([3, 0, 5]);
    cleanup();

    const onlyY = mountOffsetBox({ disableY: true });
    expect(onlyY.box.getCenter(new Vector3()).toArray()).toEqual([0, 4, 0]);
  });

  it('measures again when the resolved children change, not on every render', () => {
    const [shown, setShown] = createSignal(false);
    const onCentered = vi.fn<(box: Box3) => void>();
    let outer: Group | undefined;
    const view = renderCanvas(() => (
      <Center
        ref={(group: Group) => {
          outer = group;
        }}
        onCentered={onCentered}
      >
        <Mesh position={[1, 0, 0]}>
          <BoxGeometry args={[2, 2, 2]} />
        </Mesh>
        {shown() ? (
          <Mesh position={[9, 0, 0]}>
            <BoxGeometry args={[2, 2, 2]} />
          </Mesh>
        ) : null}
      </Center>
    ));
    if (!outer) {
      throw new Error('Center did not return its group');
    }
    expect(onCentered).toHaveBeenCalledTimes(1);

    // Frames alone measure nothing.
    view.advance(5);
    expect(onCentered).toHaveBeenCalledTimes(1);

    // A second child widens the box, so the offset moves.
    setShown(true);
    flush();
    expect(onCentered).toHaveBeenCalledTimes(2);
    expect(measure(outer).getCenter(new Vector3()).toArray()).toEqual([0, 0, 0]);
    expect(outer.children[0].position.x).toBeCloseTo(-5);
  });

  it('calls onCentered with the box', () => {
    const boxes: Box3[] = [];
    renderCanvas(() => (
      <Center
        onCentered={(box: Box3) => {
          boxes.push(box);
        }}
      >
        <Mesh position={[3, 4, 5]}>
          <BoxGeometry args={[2, 4, 6]} />
        </Mesh>
      </Center>
    ));
    expect(boxes).toHaveLength(1);
    expect(boxes[0].min.toArray()).toEqual([2, 2, 2]);
    expect(boxes[0].max.toArray()).toEqual([4, 6, 8]);
  });

  it('measures in its own space, whatever the group position', () => {
    let outer: Group | undefined;
    renderCanvas(() => (
      <Center
        ref={(group: Group) => {
          outer = group;
        }}
        position={[10, 0, 0]}
      >
        <Mesh position={[3, 4, 5]}>
          <BoxGeometry args={[2, 4, 6]} />
        </Mesh>
      </Center>
    ));
    if (!outer) {
      throw new Error('Center did not return its group');
    }
    expect(measure(outer).getCenter(new Vector3()).toArray()).toEqual([10, 0, 0]);
  });

  it('keeps the group in place when it has no children', () => {
    const onCentered = vi.fn<(box: Box3) => void>();
    const view = renderCanvas(() => <Center onCentered={onCentered} />);
    const [group] = view.scene.children;
    expect(group.children[0].position.toArray()).toEqual([0, 0, 0]);
    expect(onCentered).not.toHaveBeenCalled();
  });

  it('removes its inner group and the offset when unmounted', () => {
    let outer: Group | undefined;
    const view = renderCanvas(() => (
      <Center
        ref={(group: Group) => {
          outer = group;
        }}
      >
        <Mesh position={[3, 4, 5]}>
          <BoxGeometry />
        </Mesh>
      </Center>
    ));
    const inner = outer?.children[0];
    expect(inner?.position.toArray()).toEqual([-3, -4, -5]);
    view.unmount();
    expect(inner?.position.toArray()).toEqual([0, 0, 0]);
    expect(outer?.children).toHaveLength(0);
  });

  it('handle exposes recenter() for changes it cannot see, such as a geometry edited in place', () => {
    let handle: CenterHandle | undefined;
    let outer: Group | undefined;
    let geometry: BoxGeometryImpl | undefined;
    const onCentered = vi.fn<(box: Box3) => void>();
    renderCanvas(() => (
      <Center
        ref={(group: Group) => {
          outer = group;
        }}
        handle={(value: CenterHandle) => {
          handle = value;
        }}
        onCentered={onCentered}
      >
        <Mesh>
          <BoxGeometry
            args={[2, 2, 2]}
            ref={(value: BoxGeometryImpl) => {
              geometry = value;
            }}
          />
        </Mesh>
      </Center>
    ));
    if (!outer || !handle || !geometry) {
      throw new Error('Center did not give its group and handle');
    }

    // The geometry moves in place. Nothing re-measures until `recenter()` is called.
    geometry.translate(6, 0, 0);
    geometry.computeBoundingBox();
    expect(measure(outer).getCenter(new Vector3()).x).toBeCloseTo(6);
    handle.recenter();
    expect(measure(outer).getCenter(new Vector3()).x).toBeCloseTo(0);
    expect(onCentered).toHaveBeenCalledTimes(2);
  });

  it('measures in its own space under a scaled and rotated parent', () => {
    let outer: Group | undefined;
    let handle: CenterHandle | undefined;
    renderCanvas(() => (
      <GroupComponent position={[10, 0, 0]} scale={2} rotation={[0, Math.PI / 2, 0]}>
        <Center
          ref={(group: Group) => {
            outer = group;
          }}
          handle={(value: CenterHandle) => {
            handle = value;
          }}
        >
          <Mesh position={[3, 4, 5]}>
            <BoxGeometry args={[2, 4, 6]} />
          </Mesh>
        </Center>
      </GroupComponent>
    ));
    if (!outer || !handle) {
      throw new Error('Center did not give its group and handle');
    }

    // The parent matrices are current now, as they are after a frame.
    outer.parent?.updateWorldMatrix(true, true);
    handle.recenter();
    expect(outer.children[0].position.toArray()).toEqual([-3, -4, -5]);
    const center = measure(outer).getCenter(new Vector3());
    expect(center.distanceTo(new Vector3(10, 0, 0))).toBeCloseTo(0);
  });

  describe('prop changes', () => {
    /** Mounts a `Center` of a 2x4x6 box at (3, 4, 5) with one prop bound to a signal. */
    function mountWith(
      key: string,
      initial: boolean,
    ): { inner: Object3DImpl; set: (value: boolean) => void } {
      const [value, setValue] = createSignal(initial);
      let outer: Group | undefined;
      renderCanvas(() => {
        const flags = {
          get [key]() {
            return value();
          },
        };
        return (
          <Center
            ref={(group: Group) => {
              outer = group;
            }}
            {...flags}
          >
            <Mesh position={[3, 4, 5]}>
              <BoxGeometry args={[2, 4, 6]} />
            </Mesh>
          </Center>
        );
      });
      const inner = outer?.children[0];
      if (!(inner instanceof Object3DImpl) || !outer) {
        throw new Error('Center did not return its group');
      }
      return {
        inner,
        set: (next) => {
          setValue(next);
          flush();
        },
      };
    }

    const cases: [string, number, number][] = [
      ['top', 1, 2],
      ['bottom', 1, -2],
      ['left', 0, -1],
      ['right', 0, 1],
      ['front', 2, 3],
      ['back', 2, -3],
    ];
    for (const [key, axis, shift] of cases) {
      it(`centers again when ${key} changes`, () => {
        const mounted = mountWith(key, false);
        const centered = [-3, -4, -5];
        expect(mounted.inner.position.toArray()).toEqual(centered);
        mounted.set(true);
        expect(mounted.inner.position.getComponent(axis)).toBeCloseTo(centered[axis] + shift);
        mounted.set(false);
        expect(mounted.inner.position.toArray()).toEqual(centered);
      });
    }

    const disables: [string, number][] = [
      ['disableX', 0],
      ['disableY', 1],
      ['disableZ', 2],
    ];
    for (const [key, axis] of disables) {
      it(`centers again when ${key} changes`, () => {
        const mounted = mountWith(key, false);
        mounted.set(true);
        expect(mounted.inner.position.getComponent(axis)).toBe(0);
        mounted.set(false);
        expect(mounted.inner.position.toArray()).toEqual([-3, -4, -5]);
      });
    }
  });
});
