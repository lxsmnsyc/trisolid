import type { Intersection, Object3D } from 'three';
import { Raycaster, Vector2 } from 'three';
import type { CanvasProps, ThreeState } from '../core/types';
import type { EventRegistry, HoverEntry, TargetEntry } from './registry';
import { getHoverKey, getRegistry, getRoots } from './registry';
import type { EventProps, ThreeEvent } from './types';

/** A click moved this many CSS pixels or more between pointerdown and click is a drag. */
const CLICK_DISTANCE = 3;

/** What one DOM event shares across the handlers it calls. */
interface Dispatch<E extends Event> {
  readonly nativeEvent: E;
  readonly hits: Intersection[];
  readonly state: ThreeState;
  readonly raycaster: Raycaster;
  readonly pointer: Vector2;
  stopped: boolean;
}

function createEvent<E extends Event>(
  dispatch: Dispatch<E>,
  hit: Intersection,
  eventObject: Object3D,
): ThreeEvent<E> {
  return {
    nativeEvent: dispatch.nativeEvent,
    object: hit.object,
    eventObject,
    point: hit.point,
    distance: hit.distance,
    face: hit.face,
    uv: hit.uv,
    instanceId: hit.instanceId,
    intersections: dispatch.hits,
    ray: dispatch.raycaster.ray.clone(),
    camera: dispatch.state.camera,
    pointer: dispatch.pointer.clone(),
    stopPropagation() {
      dispatch.stopped = true;
    },
  };
}

/**
 * Calls `key` on every handler set of `object`, reading each handler now. The event is built
 * only when a handler for `key` exists.
 */
function callHandlers<E extends Event>(
  registry: EventRegistry,
  object: Object3D,
  key: keyof EventProps,
  dispatch: Dispatch<E>,
  hit: Intersection,
): void {
  const list = registry.handlers.get(object);
  if (!list) {
    return;
  }

  // A handler can dispose an owner and remove a set, so a list of several is copied first.
  const sets = list.length > 1 ? [...list] : list;
  let event: ThreeEvent<E> | undefined;
  for (const handlers of sets) {
    const handler: unknown = handlers[key];
    if (typeof handler === 'function') {
      event ??= createEvent(dispatch, hit, object);
      Reflect.apply(handler, undefined, [event]);
    }
  }
}

/** Whether `object` is `ancestor` or one of its descendants. */
function isWithin(object: Object3D, ancestor: Object3D): boolean {
  for (let current: Object3D | null = object; current; current = current.parent) {
    if (current === ancestor) {
      return true;
    }
  }
  return false;
}

/** Whether `object` is in the scene of `state`. */
function isInScene(state: ThreeState, object: Object3D): boolean {
  return isWithin(object, state.scene);
}

/**
 * Listens for pointer events on `state.canvas`. Called by `Canvas`. Returns the disconnect step.
 * Each DOM event raycasts once, against the objects that have a handler and their descendants.
 */
// oxlint-disable-next-line import/prefer-default-export
export function connectEvents(
  state: ThreeState,
  props: Pick<CanvasProps, 'onPointerMissed'>,
): () => void {
  const registry = getRegistry(state);
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let down: { x: number; y: number } | undefined;
  let lastMove: PointerEvent | undefined;

  // Reused on every event. Handlers that dispatch another event on the canvas from inside a
  // handler are not supported.
  const roots: Object3D[] = [];
  const seen = new Set<string>();
  const allTargets = new Set<string>();
  const allHovered = new Set<string>();
  const reachedTargets = new Set<string>();
  const reachedHovered = new Set<string>();

  function intersect(event: MouseEvent): Intersection[] {
    // Normalized device coordinates. The size comes from the state, which jsdom can set too.
    const { width, height } = state.size;
    if (width <= 0 || height <= 0) {
      return [];
    }
    const rect = state.canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / width) * 2 - 1,
      -((event.clientY - rect.top) / height) * 2 + 1,
    );
    const camera = state.camera;
    camera.updateWorldMatrix(true, false);
    raycaster.setFromCamera(pointer, camera);

    // Raycast the cached roots that are in the scene. World matrices come from the last frame.
    roots.length = 0;
    for (const object of getRoots(registry)) {
      if (isInScene(state, object)) {
        roots.push(object);
      }
    }
    const hits = roots.length > 0 ? raycaster.intersectObjects(roots, true, []) : [];
    roots.length = 0;
    return hits;
  }

  function createDispatch<E extends MouseEvent>(nativeEvent: E): Dispatch<E> {
    return {
      nativeEvent,
      hits: intersect(nativeEvent),
      state,
      raycaster,
      pointer,
      stopped: false,
    };
  }

  /** The nearest object with a handler on the path of `hit`. */
  function findTarget(hit: Intersection): Object3D | undefined {
    for (let object: Object3D | null = hit.object; object; object = object.parent) {
      if (registry.active.has(object)) {
        return object;
      }
    }
    return undefined;
  }

  /**
   * Walks the hits nearest first, and each hit up through its ancestors with a handler. Each
   * object is visited once, at its nearest hit. Stops when a handler calls `stopPropagation`.
   */
  function propagate<E extends MouseEvent>(
    dispatch: Dispatch<E>,
    visit: (object: Object3D, hit: Intersection) => void,
  ): void {
    seen.clear();
    for (const hit of dispatch.hits) {
      for (let object: Object3D | null = hit.object; object; object = object.parent) {
        const key = getHoverKey(object, hit);
        if (registry.active.has(object) && !seen.has(key)) {
          seen.add(key);
          visit(object, hit);
          if (dispatch.stopped) {
            return;
          }
        }
      }
    }
  }

  /** Calls `key` on every object reached by `propagate`. */
  function dispatchAll(nativeEvent: MouseEvent, key: keyof EventProps): void {
    const dispatch = createDispatch(nativeEvent);
    propagate(dispatch, (object, hit) => {
      callHandlers(registry, object, key, dispatch, hit);
    });
  }

  /** Fires `onPointerOut` on every object the target's over reached. Out cannot be stopped. */
  function fireOut(dispatch: Dispatch<PointerEvent>, entry: TargetEntry): void {
    for (const object of entry.path) {
      callHandlers(registry, object, 'onPointerOut', dispatch, entry.hit);
    }
  }

  function fireLeave(dispatch: Dispatch<PointerEvent>, entry: HoverEntry): void {
    callHandlers(registry, entry.object, 'onPointerLeave', dispatch, entry.hit);
  }

  /** Fires out for the targets and leave for the hovered objects not kept, and drops them. */
  function leaveExcept(
    dispatch: Dispatch<PointerEvent>,
    keepTargets: ReadonlySet<string>,
    keepHovered: ReadonlySet<string>,
  ): void {
    // Out first, then leave, as in the DOM. Records are dropped before their handler runs.
    for (const [key, entry] of registry.targets) {
      if (!keepTargets.has(key)) {
        registry.targets.delete(key);
        fireOut(dispatch, entry);
      }
    }
    for (const [key, entry] of registry.hovered) {
      if (!keepHovered.has(key)) {
        registry.hovered.delete(key);
        fireLeave(dispatch, entry);
      }
    }
  }

  /** Records a new target and fires over on it and its ancestors with a handler. */
  function enterTarget(
    dispatch: Dispatch<PointerEvent>,
    target: Object3D,
    hit: Intersection,
  ): void {
    const entry: TargetEntry = { object: target, hit, path: [] };
    registry.targets.set(getHoverKey(target, hit), entry);
    for (let object: Object3D | null = target; object; object = object.parent) {
      if (registry.active.has(object)) {
        entry.path.push(object);
        callHandlers(registry, object, 'onPointerOver', dispatch, hit);
        if (dispatch.stopped) {
          return;
        }
      }
    }
  }

  function handleMove(nativeEvent: PointerEvent): void {
    lastMove = nativeEvent;
    const dispatch = createDispatch(nativeEvent);

    // Leave what the pointer is no longer over at all.
    allTargets.clear();
    allHovered.clear();
    for (const hit of dispatch.hits) {
      const target = findTarget(hit);
      if (!target) {
        continue;
      }
      allTargets.add(getHoverKey(target, hit));
      for (let object: Object3D | null = target; object; object = object.parent) {
        if (registry.active.has(object)) {
          allHovered.add(getHoverKey(object, hit));
        }
      }
    }
    leaveExcept(dispatch, allTargets, allHovered);

    // Walk the hits nearest first. Every hit records its target, and a new target fires over
    // on its path. Enter fires once per object, then move.
    reachedTargets.clear();
    reachedHovered.clear();
    seen.clear();
    walk: for (const hit of dispatch.hits) {
      const target = findTarget(hit);
      if (!target) {
        continue;
      }
      const targetKey = getHoverKey(target, hit);
      reachedTargets.add(targetKey);
      const targetEntry = registry.targets.get(targetKey);
      if (targetEntry) {
        targetEntry.hit = hit;
      } else {
        enterTarget(dispatch, target, hit);
        if (dispatch.stopped) {
          break;
        }
      }

      for (let object: Object3D | null = target; object; object = object.parent) {
        const key = getHoverKey(object, hit);
        if (!registry.active.has(object) || seen.has(key)) {
          continue;
        }
        seen.add(key);
        reachedHovered.add(key);
        const entry = registry.hovered.get(key);
        if (entry) {
          entry.hit = hit;
        } else {
          registry.hovered.set(key, { object, hit });
          callHandlers(registry, object, 'onPointerEnter', dispatch, hit);
        }
        callHandlers(registry, object, 'onPointerMove', dispatch, hit);
        if (dispatch.stopped) {
          break walk;
        }
      }
    }

    // Leave what `stopPropagation` hid behind a nearer hit.
    if (dispatch.stopped) {
      leaveExcept(dispatch, reachedTargets, reachedHovered);
    }
  }

  function createEmptyDispatch(nativeEvent: PointerEvent): Dispatch<PointerEvent> {
    return { nativeEvent, hits: [], state, raycaster, pointer, stopped: false };
  }

  function handleLeave(nativeEvent: PointerEvent): void {
    reachedTargets.clear();
    reachedHovered.clear();
    leaveExcept(createEmptyDispatch(nativeEvent), reachedTargets, reachedHovered);
  }

  // An object losing its last handler set gets out, then leave, with the last pointermove
  // event. Records that reached it through their path are released too.
  function release(removed: Object3D): void {
    if (!lastMove) {
      return;
    }
    const dispatch = createEmptyDispatch(lastMove);
    for (const [key, entry] of registry.targets) {
      if (entry.path.includes(removed)) {
        registry.targets.delete(key);
        fireOut(dispatch, entry);
      }
    }
    for (const [key, entry] of registry.hovered) {
      if (isWithin(entry.object, removed)) {
        registry.hovered.delete(key);
        fireLeave(dispatch, entry);
      }
    }
  }
  registry.release = release;

  function handleDown(nativeEvent: PointerEvent): void {
    // The objects reached on pointerdown are the only ones a later click can call.
    down = { x: nativeEvent.clientX, y: nativeEvent.clientY };
    registry.pressed.clear();
    const dispatch = createDispatch(nativeEvent);
    propagate(dispatch, (object, hit) => {
      registry.pressed.add(object);
      callHandlers(registry, object, 'onPointerDown', dispatch, hit);
    });
  }

  function handleUp(nativeEvent: PointerEvent): void {
    dispatchAll(nativeEvent, 'onPointerUp');
  }

  function handleClick(nativeEvent: MouseEvent): void {
    // A click with no pointerdown before it, or one that moved too far, is not a click.
    const start = down;
    down = undefined;
    if (
      !start ||
      Math.hypot(nativeEvent.clientX - start.x, nativeEvent.clientY - start.y) >= CLICK_DISTANCE
    ) {
      registry.pressed.clear();
      return;
    }

    // Only objects hit by both pointerdown and this click get `onClick`.
    const dispatch = createDispatch(nativeEvent);
    let reached = 0;
    propagate(dispatch, (object, hit) => {
      reached++;
      if (registry.pressed.has(object)) {
        callHandlers(registry, object, 'onClick', dispatch, hit);
      }
    });
    registry.pressed.clear();

    // `onPointerMissed` is read now, so a later prop value is used.
    if (reached === 0) {
      props.onPointerMissed?.(nativeEvent);
    }
  }

  function handleDoubleClick(nativeEvent: MouseEvent): void {
    dispatchAll(nativeEvent, 'onDoubleClick');
  }

  function handleContextMenu(nativeEvent: MouseEvent): void {
    dispatchAll(nativeEvent, 'onContextMenu');
  }

  function handleWheel(nativeEvent: WheelEvent): void {
    dispatchAll(nativeEvent, 'onWheel');
  }

  // Listen on the canvas. `wheel` is passive: trisolid never calls `preventDefault`.
  const canvas = state.canvas;
  canvas.addEventListener('pointermove', handleMove);
  canvas.addEventListener('pointerleave', handleLeave);
  canvas.addEventListener('pointerdown', handleDown);
  canvas.addEventListener('pointerup', handleUp);
  canvas.addEventListener('click', handleClick);
  canvas.addEventListener('dblclick', handleDoubleClick);
  canvas.addEventListener('contextmenu', handleContextMenu);
  canvas.addEventListener('wheel', handleWheel, { passive: true });

  return () => {
    canvas.removeEventListener('pointermove', handleMove);
    canvas.removeEventListener('pointerleave', handleLeave);
    canvas.removeEventListener('pointerdown', handleDown);
    canvas.removeEventListener('pointerup', handleUp);
    canvas.removeEventListener('click', handleClick);
    canvas.removeEventListener('dblclick', handleDoubleClick);
    canvas.removeEventListener('contextmenu', handleContextMenu);
    canvas.removeEventListener('wheel', handleWheel);
    if (registry.release === release) {
      registry.release = undefined;
    }
    registry.hovered.clear();
    registry.targets.clear();
    registry.pressed.clear();
  };
}
