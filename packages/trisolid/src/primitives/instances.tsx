import type { JSX } from '@solidjs/web';
import {
  DEV,
  children,
  createMemo,
  createRenderEffect,
  createSignal,
  merge,
  onCleanup,
  untrack,
} from 'solid-js';
import type { ColorRepresentation } from 'three';
import { Color, InstancedMesh, Object3D } from 'three';
import { bindProps, setProp } from '../core/bind-props';
import type { Object3DProps } from '../core/types';
import { findThree } from '../core/use-three';
import type { EventProps, ThreeEvent } from '../events/types';
import { syncInstanceChildren } from './create-component';

/** Buffer size when `limit` is not set. */
const DEFAULT_LIMIT = 1000;

/** Props that are not bound to the `Instance` object. */
const EVENT_NAMES: readonly string[] = [
  'onClick',
  'onDoubleClick',
  'onContextMenu',
  'onPointerDown',
  'onPointerUp',
  'onPointerMove',
  'onPointerOver',
  'onPointerOut',
  'onPointerEnter',
  'onPointerLeave',
  'onWheel',
];
const EVENT_PROPS: ReadonlySet<string> = new Set(EVENT_NAMES);
const INSTANCE_SKIP: ReadonlySet<string> = new Set(['children', 'ref', 'color']);
const INSTANCES_SKIP: ReadonlySet<string> = new Set(['limit', 'range']);

const WHITE = new Color(1, 1, 1);

/** The write queue of one `Instances` mesh. */
interface MeshState {
  mesh: InstancedMesh;
  /** Records whose matrix or color changed since the last flush. */
  dirty: Set<InstanceRecord>;
  /** Asks for a flush in the current Solid flush. */
  request(): void;
  invalidate(): void;
}

/** What `Instances` knows about one `Instance` object. */
interface InstanceRecord {
  object: Object3D;
  /** The `Instance` props. The handlers are read from them when an event fires. */
  props: EventProps;
  /** `undefined` until the `color` prop is set, and again when it is unset. */
  color: Color | undefined;
  /** The mesh that adopted this instance, and its slot in the buffers. */
  state: MeshState | undefined;
  index: number;
  matrixDirty: boolean;
  colorDirty: boolean;
}

const records = new WeakMap<Object3D, InstanceRecord>();

function isObject3D(value: unknown): value is Object3D {
  return value instanceof Object3D;
}

function findRecord(value: unknown): InstanceRecord | undefined {
  return isObject3D(value) ? records.get(value) : undefined;
}

/**
 * Finds the handlers of the `Instance` at slot `instanceId`, in the order the `Instances`
 * children resolved. Returns `undefined` when the id is missing or has no `Instance`.
 */
export function findInstanceHandlers(
  instances: readonly Object3D[],
  instanceId: number | undefined,
): EventProps | undefined {
  if (instanceId === undefined) {
    return undefined;
  }
  return findRecord(instances[instanceId])?.props;
}

/** Queues a write of the matrix, the color or both. An instance with no mesh has nothing to write. */
function markDirty(record: InstanceRecord, matrix: boolean, color: boolean): void {
  const { state } = record;
  if (!state) {
    return;
  }
  record.matrixDirty ||= matrix;
  record.colorDirty ||= color;
  state.dirty.add(record);
  state.request();
}

/**
 * Writes every queued instance, then sets `needsUpdate` once per buffer, clears the bounds once
 * and asks for one render. An instance past `limit` has no slot and is skipped.
 */
function flushDirty(state: MeshState): void {
  const { mesh, dirty } = state;
  if (dirty.size === 0) {
    return;
  }

  // Write the matrix and color of each queued instance.
  let wroteMatrix = false;
  let wroteColor = false;
  for (const record of dirty) {
    if (record.index < mesh.instanceMatrix.count) {
      if (record.matrixDirty) {
        record.object.updateMatrix();
        mesh.setMatrixAt(record.index, record.object.matrix);
        wroteMatrix = true;
      }
      // The color buffer exists once any instance has a color, and the others are white.
      if (record.colorDirty) {
        if (record.color) {
          mesh.setColorAt(record.index, record.color);
          wroteColor = true;
        } else if (mesh.instanceColor) {
          mesh.setColorAt(record.index, WHITE);
          wroteColor = true;
        }
      }
    }
    record.matrixDirty = false;
    record.colorDirty = false;
  }
  dirty.clear();

  // One update per buffer. Raycasting reuses the bounds until they are cleared.
  if (wroteMatrix) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingBox = null;
    mesh.boundingSphere = null;
  }
  if (wroteColor && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  state.invalidate();
}

/** Puts the values of a resolved children tree into `out`, in order. */
function collectValues(value: unknown, out: unknown[]): unknown[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectValues(item, out);
    }
  } else if (value !== null && value !== undefined && typeof value !== 'boolean') {
    out.push(value);
  }
  return out;
}

/** Whether `handlers` has a function at `name`. Reading it tracks the prop. */
function hasHandler(handlers: object, name: string): boolean {
  return typeof Reflect.get(handlers, name) === 'function';
}

/** Calls the handler `name` of `handlers`, if there is one. */
function callHandler(handlers: object | undefined, name: string, event: unknown): void {
  if (!handlers) {
    return;
  }
  const handler: unknown = Reflect.get(handlers, name);
  if (typeof handler === 'function') {
    Reflect.apply(handler, undefined, [event]);
  }
}

/** The instances reached by the last pointerdown, and its native event. */
interface PressedInstances {
  native: unknown;
  ids: Set<number>;
}

/**
 * One event handler for the `InstancedMesh`. It calls the handler of the `Instance` that was hit,
 * then the handler `Instances` got itself, unless the `Instance` handler stopped the event.
 * `down` holds the instances the last pointerdown reached (a ray can reach several): `onClick`
 * of an `Instance` runs only when it is one of them.
 */
function createRouter(
  name: string,
  getInstances: () => readonly Object3D[],
  own: EventProps,
  down: PressedInstances,
): (event: ThreeEvent<Event>) => void {
  return (event) => {
    // A pointerdown that reaches several instances calls this once for each, with one native event.
    if (name === 'onPointerDown') {
      if (down.native !== event.nativeEvent) {
        down.native = event.nativeEvent;
        down.ids.clear();
      }
      if (event.instanceId !== undefined) {
        down.ids.add(event.instanceId);
      }
    }

    // Watch `stopPropagation` while the `Instance` handler runs.
    const skip =
      name === 'onClick' && (event.instanceId === undefined || !down.ids.has(event.instanceId));
    const handlers = skip ? undefined : findInstanceHandlers(getInstances(), event.instanceId);
    const original = event.stopPropagation.bind(event);
    const state = { stopped: false };
    event.stopPropagation = () => {
      state.stopped = true;
      original();
    };
    try {
      callHandler(handlers, name, event);
    } finally {
      event.stopPropagation = original;
    }

    // The mesh's own handler is the next step of the bubble.
    if (!state.stopped) {
      callHandler(own, name, event);
    }
  };
}

/**
 * Draws its `Instance` children as one `InstancedMesh`. `limit` is the buffer size, fixed at
 * creation (default 1000). `range` is how many instances to draw. Geometry and material are
 * children, as on `Mesh`. Instances past `limit` get no slot. Each `Instance` must be a direct
 * child, not inside a `Group`.
 */
export function Instances(
  props: { limit?: number; range?: number } & Object3DProps<InstancedMesh>,
): JSX.Element {
  const three = findThree();
  const limit = untrack(() => props.limit ?? DEFAULT_LIMIT);
  const mesh = new InstancedMesh(undefined, undefined, limit);
  mesh.count = 0;

  // The write queue. A prop effect queues a record and bumps `tick`, and one effect flushes.
  const [tick, setTick] = createSignal(0, { ownedWrite: true });
  const state: MeshState = {
    mesh,
    dirty: new Set(),
    request() {
      setTick((value) => value + 1);
    },
    invalidate() {
      three?.invalidate();
    },
  };

  // Resolve the children once. `Instance` objects feed the buffers, the rest goes to the mesh.
  const resolved = children(() => props.children);
  const values = createMemo(() => collectValues(resolved(), []));
  const instances = createMemo(() => {
    const found: Object3D[] = [];
    for (const value of values()) {
      if (isObject3D(value) && records.has(value)) {
        found.push(value);
      }
    }
    return found;
  });
  const rest = createMemo(() => {
    const others: unknown[] = [];
    for (const value of values()) {
      if (!findRecord(value)) {
        others.push(value);
      }
    }
    return others;
  });

  // The handler names that something listens to, on `Instances` or on any `Instance`. An
  // `onClick` on an `Instance` also needs `onPointerDown`, to know where the press began.
  const active = createMemo(() => {
    const names = new Set<string>();
    for (const name of EVENT_NAMES) {
      if (hasHandler(props, name)) {
        names.add(name);
      }
    }
    for (const object of instances()) {
      const record = records.get(object);
      if (record) {
        for (const name of EVENT_NAMES) {
          if (hasHandler(record.props, name)) {
            names.add(name);
          }
        }
      }
    }
    if (names.has('onClick')) {
      names.add('onPointerDown');
    }
    return names;
  });

  // One handler set on the mesh, routing by `instanceId`. Each handler exists only while
  // something listens, so a mesh with no listener is not raycast. `bindProps` registers it.
  let current: readonly Object3D[] = [];
  function getInstances(): readonly Object3D[] {
    return current;
  }
  const down: PressedInstances = { native: undefined, ids: new Set() };
  const routed: EventProps = {};
  for (const name of EVENT_NAMES) {
    const router = createRouter(name, getInstances, props, down);
    Object.defineProperty(routed, name, {
      enumerable: true,
      get: (): unknown => (active().has(name) ? router : undefined),
    });
  }
  bindProps(mesh, merge(props, routed), INSTANCES_SKIP);

  const meshProps = {
    get children() {
      // `rest` holds resolved objects, so resolving it again creates nothing.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      return rest() as unknown as JSX.Element;
    },
    // Read for the rule that a geometry or material prop wins over a child.
    get geometry(): unknown {
      const value: unknown = Reflect.get(props, 'geometry');
      return value;
    },
    get material(): unknown {
      const value: unknown = Reflect.get(props, 'material');
      return value;
    },
  };
  syncInstanceChildren(mesh, meshProps);

  // Give each `Instance` its index. Only new or moved ones are written.
  let adopted: readonly InstanceRecord[] = [];
  let warned = false;
  createRenderEffect(instances, (list) => {
    const next: InstanceRecord[] = [];
    const kept = new Set<InstanceRecord>();
    for (const [index, object] of list.entries()) {
      const record = records.get(object);
      if (record) {
        if (record.state !== state || record.index !== index) {
          record.state = state;
          record.index = index;
          record.matrixDirty = true;
          record.colorDirty = true;
          state.dirty.add(record);
        }
        next.push(record);
        kept.add(record);
      }
    }

    // Instances that went no longer write into the buffers.
    for (const record of adopted) {
      if (!kept.has(record)) {
        record.state = undefined;
        record.matrixDirty = false;
        record.colorDirty = false;
        state.dirty.delete(record);
      }
    }
    adopted = next;
    current = list;

    // One warning per mesh. The instances past `limit` get no slot.
    if (DEV && !warned && list.length > limit) {
      warned = true;
      // oxlint-disable-next-line no-console
      console.warn(`trisolid: Instances has ${list.length} instances and limit ${limit}`);
    }
    flushDirty(state);
  });

  // `count` follows the number of instances, cut by `limit` and `range`.
  createRenderEffect(
    () => ({ length: instances().length, range: props.range }),
    ({ length, range }) => {
      mesh.count = Math.max(0, Math.min(length, limit, range ?? length));
      three?.invalidate();
    },
  );

  // Prop effects queue their records and bump `tick`. This effect writes them all at once.
  createRenderEffect(tick, () => {
    flushDirty(state);
  });

  // The mesh made its own buffers, so it frees them. Instances stop writing into it.
  onCleanup(() => {
    for (const record of adopted) {
      record.state = undefined;
    }
    adopted = [];
    state.dirty.clear();
    mesh.dispose();
  });

  return mesh;
}

/**
 * One copy inside `Instances`, with its own transform, color and pointer handlers. It returns an
 * `Object3D` that `Instances` reads and never adds to the scene.
 */
export function Instance(
  props: Object3DProps<Object3D> & { color?: ColorRepresentation },
): JSX.Element {
  const object = new Object3D();
  const record: InstanceRecord = {
    object,
    props,
    color: undefined,
    state: undefined,
    index: -1,
    matrixDirty: false,
    colorDirty: false,
  };
  records.set(object, record);

  // One render effect per prop. Each applies its value and queues the matrix.
  const keys = untrack(() => Object.keys(props));
  for (const key of keys) {
    if (INSTANCE_SKIP.has(key) || EVENT_PROPS.has(key)) {
      continue;
    }
    createRenderEffect(
      (): unknown => Reflect.get(props, key),
      (value) => {
        setProp(object, key, value);
        markDirty(record, true, false);
      },
    );
  }

  // The color has its own effect, so a color change does not queue the matrix.
  createRenderEffect(
    () => props.color,
    (value) => {
      if (value === undefined) {
        record.color = undefined;
      } else {
        record.color = (record.color ?? new Color()).set(value);
      }
      markDirty(record, false, true);
    },
  );

  // A function `ref` gets the object once.
  const ref: unknown = untrack((): unknown => Reflect.get(props, 'ref'));
  if (typeof ref === 'function') {
    Reflect.apply(ref, undefined, [object]);
  }

  return object;
}
