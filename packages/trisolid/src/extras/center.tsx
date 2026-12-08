import type { JSX } from '@solidjs/web';
import type { Ref } from 'solid-js';
import { children, createEffect, onCleanup, untrack } from 'solid-js';
import { Box3, Group, Vector3 } from 'three';
import { bindProps } from '../core/bind-props';
import type { Object3DProps } from '../core/types';
import { findThree } from '../core/use-three';
import { syncInstanceChildren } from '../primitives/create-component';

export interface CenterHandle {
  /** Measures again, for changes `Center` cannot see, such as a geometry edited in place. */
  recenter(): void;
}

export type CenterProps = Object3DProps<Group> & {
  /** The box sits above the origin: its lowest point is at `y = 0`. */
  top?: boolean;
  /** The box sits below the origin: its highest point is at `y = 0`. */
  bottom?: boolean;
  /** The box sits left of the origin: its highest `x` is at `0`. */
  left?: boolean;
  /** The box sits right of the origin: its lowest `x` is at `0`. */
  right?: boolean;
  /** The box sits in front of the origin: its lowest `z` is at `0`. */
  front?: boolean;
  /** The box sits behind the origin: its highest `z` is at `0`. */
  back?: boolean;
  disableX?: boolean;
  disableY?: boolean;
  disableZ?: boolean;
  /** Called with the measured box, in the local space of the `Center` and before the offset. */
  onCentered?: (box: Box3) => void;
  handle?: Ref<CenterHandle>;
  children?: JSX.Element;
};

/** The props `Center` handles itself, so `bindProps` does not set them on the group. */
const OWN_KEYS: ReadonlySet<string> = new Set([
  'top',
  'bottom',
  'left',
  'right',
  'front',
  'back',
  'disableX',
  'disableY',
  'disableZ',
  'onCentered',
  'handle',
]);

/** Calls a Solid `ref` value, which may be a function, an array of them or `undefined`. */
function callRef<T>(ref: Ref<T> | undefined, value: T): void {
  if (Array.isArray(ref)) {
    for (const item of ref) {
      callRef(item, value);
    }
  } else if (typeof ref === 'function') {
    Reflect.apply(ref, undefined, [value]);
  }
}

/**
 * Measures `inner` in the local space of `outer`, ignoring the offset of `inner`. The world
 * matrix of `outer` is replaced during the measure and restored after, so the box does not depend
 * on where `outer` sits in the scene.
 */
function measureLocalBox(outer: Group, inner: Group, box: Box3): Box3 {
  const saved = outer.matrixWorld.clone();
  outer.matrixWorld.identity();
  inner.position.set(0, 0, 0);
  inner.updateMatrix();
  inner.updateWorldMatrix(false, true);
  box.setFromObject(inner);
  outer.matrixWorld.copy(saved);
  return box;
}

/**
 * Returns a `Group` that centers the bounding box of its children on the origin. The children sit
 * in an inner group that `Center` moves. It measures after its resolved children sync and when
 * they change, never on every frame.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Center(props: CenterProps): JSX.Element {
  const three = findThree();
  const outer = new Group();
  const inner = new Group();
  outer.add(inner);
  bindProps(outer, props, OWN_KEYS);

  // Resolve the children once, so the same value drives the sync and the measure.
  const resolved = children(() => props.children);
  syncInstanceChildren(inner, {
    get children() {
      return resolved();
    },
  });

  const box = new Box3();
  const center = new Vector3();
  const size = new Vector3();

  function recenter(): void {
    // Measure the children. With nothing to measure, the group stays at the origin.
    measureLocalBox(outer, inner, box);
    if (box.isEmpty()) {
      outer.updateWorldMatrix(true, true);
      return;
    }
    box.getCenter(center);
    box.getSize(size);

    // A side flag moves the box next to the origin instead of onto it.
    let offsetX = -center.x;
    let offsetY = -center.y;
    let offsetZ = -center.z;
    if (untrack(() => props.right)) {
      offsetX += size.x / 2;
    } else if (untrack(() => props.left)) {
      offsetX -= size.x / 2;
    }
    if (untrack(() => props.top)) {
      offsetY += size.y / 2;
    } else if (untrack(() => props.bottom)) {
      offsetY -= size.y / 2;
    }
    if (untrack(() => props.front)) {
      offsetZ += size.z / 2;
    } else if (untrack(() => props.back)) {
      offsetZ -= size.z / 2;
    }

    // A disabled axis keeps no offset.
    inner.position.set(
      untrack(() => props.disableX) ? 0 : offsetX,
      untrack(() => props.disableY) ? 0 : offsetY,
      untrack(() => props.disableZ) ? 0 : offsetZ,
    );
    outer.updateWorldMatrix(true, true);
    three?.invalidate();
    untrack(() => props.onCentered)?.(box.clone());
  }

  // A user effect runs after the render effect that synced the children.
  createEffect(
    () => [
      resolved(),
      props.top,
      props.bottom,
      props.left,
      props.right,
      props.front,
      props.back,
      props.disableX,
      props.disableY,
      props.disableZ,
    ],
    () => {
      recenter();
    },
  );

  // The handle is read once, so a new `handle` prop is not called again.
  callRef(
    untrack(() => props.handle),
    { recenter },
  );

  // Unmounting clears the offset and detaches the inner group.
  onCleanup(() => {
    inner.position.set(0, 0, 0);
    outer.remove(inner);
    three?.invalidate();
  });

  return outer;
}
