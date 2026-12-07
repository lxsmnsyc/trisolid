import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import {
  For,
  Loading,
  Show,
  children,
  createMemo,
  createRenderEffect,
  createRoot,
  createSignal,
  flush,
  onCleanup,
} from 'solid-js';
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';

// Proves the core-api v4 tree with plain `Object3D`s: components return their object, each
// prop is bound by its own render effect, and a parent keeps its object's children in sync
// with what its `children` resolve to, the way `insert` in `@solidjs/web` does for DOM nodes.

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Waits for pending promises and the flush they schedule. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}

/** Keeps the `Object3D`s of a resolved children value, in order, and skips everything else. */
function collectObjects(value: unknown, out: Object3D[] = []): Object3D[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectObjects(item, out);
    }
  } else if (isObject3D(value)) {
    out.push(value);
  }
  return out;
}

function isObject3D(value: unknown): value is Object3D {
  return value instanceof Object3D;
}

/**
 * Puts the synced objects in `next` order inside `parent.children`, in the slots they already
 * hold, so objects the sync does not own keep their places. `reconcileArrays` keeps DOM order
 * the same way.
 */
function placeInOrder(parent: Object3D, next: Object3D[]): void {
  // Find the slots the synced objects hold, in child order.
  const synced = new Set(next);
  const slots: number[] = [];
  for (const [index, child] of parent.children.entries()) {
    if (synced.has(child)) {
      slots.push(index);
    }
  }

  // Write the objects back into those slots in resolved order.
  for (const [index, slot] of slots.entries()) {
    parent.children[slot] = next[index];
  }
}

/**
 * The test's minimal `syncChildren`. Like `insert`, one render effect resolves the children in
 * its compute and reconciles the parent in its apply: objects that went are removed, new ones
 * are added, kept ones stay, and all of them end in resolved order. Disposing the owner removes
 * what is left. `applies`, when given, gets the child names after every apply.
 */
function syncChildren(
  parent: Object3D,
  resolved: Accessor<unknown>,
  log: string[],
  applies?: string[][],
): void {
  let current: Object3D[] = [];

  createRenderEffect(
    () => collectObjects(resolved()),
    (next) => {
      // Remove the objects that are no longer in the result.
      const kept = new Set(next);
      for (const object of current) {
        if (!kept.has(object)) {
          parent.remove(object);
          log.push(`remove ${object.name} from ${parent.name}`);
        }
      }

      // Add the objects that are new. Kept objects are not touched.
      const had = new Set(current);
      for (const object of next) {
        if (!had.has(object)) {
          parent.add(object);
          log.push(`add ${object.name} to ${parent.name}`);
        }
      }

      // Kept objects may have moved in the result.
      placeInOrder(parent, next);
      current = next;
      applies?.push(getChildNames(parent));
    },
  );

  // The root may be a scene the user owns, so the children are taken off it on dispose.
  onCleanup(() => {
    for (const object of current) {
      parent.remove(object);
      log.push(`remove ${object.name} from ${parent.name}`);
    }
    current = [];
  });
}

/**
 * A 3D component as core-api v4 describes it. It binds `name` with its own render effect,
 * syncs its children into its object and returns the object.
 */
function Obj(props: { name: string; log: string[]; children?: JSX.Element }): JSX.Element {
  const object = new Object3D();

  // One render effect per prop. A pending value makes the nearest `Loading` pending.
  createRenderEffect(
    () => props.name,
    (name) => {
      object.name = name;
      props.log.push(`name ${name}`);
    },
  );

  // Children resolve inside this component's owner and go into this object.
  const resolved = children(() => props.children);
  syncChildren(object, resolved, props.log);

  onCleanup(() => {
    props.log.push(`dispose ${object.name}`);
  });

  // Solid 2.0's `JSX.Element` accepts any object without `call`, `apply` or `bind`, so the
  // object is returned with no cast.
  return object;
}

/** A stand-in for `Canvas` under `render()`: it renders a `<div>` and syncs its children into `root`. */
function FakeCanvas(props: {
  root: Object3D;
  log: string[];
  applies: string[][];
  children?: JSX.Element;
}): JSX.Element {
  const resolved = children(() => props.children);
  // The root object is fixed for the life of the canvas, so reading it once is the intent.
  // oxlint-disable-next-line solid/reactivity
  syncChildren(props.root, resolved, props.log, props.applies);
  return <div />;
}

type MountMode = 'createRoot' | 'render';

interface Mounted {
  root: Object3D;
  /** The root's child names after each apply of its sync effect. */
  applies: string[][];
  element: HTMLElement | null;
  dispose: () => void;
}

/** Mounts `code` under a root object, through `createRoot` or through `render()`. */
function mount(mode: MountMode, log: string[], code: () => JSX.Element): Mounted {
  const root = new Object3D();
  root.name = 'root';
  const applies: string[][] = [];

  if (mode === 'createRoot') {
    const dispose = createRoot((done) => {
      const resolved = children(code);
      syncChildren(root, resolved, log, applies);
      return done;
    });
    return { root, applies, element: null, dispose };
  }

  const element = document.createElement('div');
  const dispose = render(
    () => (
      <FakeCanvas root={root} log={log} applies={applies}>
        {code()}
      </FakeCanvas>
    ),
    element,
  );
  return { root, applies, element, dispose };
}

function getChildNames(object: Object3D): string[] {
  const names: string[] = [];
  for (const child of object.children) {
    names.push(child.name);
  }
  return names;
}

describe.each(['createRoot', 'render'] as const)('returned-object tree under %s', (mode) => {
  it('configures an object before its parent attaches it when nothing is pending', () => {
    const log: string[] = [];
    const view = mount(mode, log, () => (
      <Obj name="a" log={log}>
        <Obj name="a1" log={log} />
      </Obj>
    ));
    flush();

    expect(getChildNames(view.root)).toEqual(['a']);
    expect(getChildNames(view.root.children[0])).toEqual(['a1']);
    expect(log).toEqual(['name a', 'name a1', 'add a1 to a', 'add a to root']);
    if (view.element) {
      expect(view.element.innerHTML).toBe('<div></div>');
    }
    view.dispose();
  });

  it('keeps the object attached when a prop changes', () => {
    const log: string[] = [];
    const [name, setName] = createSignal('a');
    const view = mount(mode, log, () => <Obj name={name()} log={log} />);
    flush();
    const object = view.root.children[0];

    log.length = 0;
    setName('b');
    flush();
    expect(log).toEqual(['name b']);
    expect(view.root.children).toEqual([object]);
    view.dispose();
  });

  it('adds and removes a subtree with Show', () => {
    const log: string[] = [];
    const [on, setOn] = createSignal(true);
    const view = mount(mode, log, () => (
      <>
        <Obj name="static" log={log} />
        <Show when={on()} fallback={<Obj name="off" log={log} />}>
          <Obj name="on" log={log}>
            <Obj name="on1" log={log} />
          </Obj>
        </Show>
      </>
    ));
    flush();
    expect(getChildNames(view.root)).toEqual(['static', 'on']);

    log.length = 0;
    setOn(false);
    flush();
    expect(getChildNames(view.root)).toEqual(['static', 'off']);
    // Show builds the fallback, then disposes the old branch child first. The root swaps both
    // objects in its next apply.
    expect(log).toEqual([
      'name off',
      'dispose on1',
      'dispose on',
      'remove on1 from on',
      'remove on from root',
      'add off to root',
    ]);

    log.length = 0;
    setOn(true);
    flush();
    expect(getChildNames(view.root)).toEqual(['static', 'on']);
    view.dispose();
  });

  it('adds, removes and keeps items with For keyed by reference', () => {
    const log: string[] = [];
    const a = { id: 'a' };
    const b = { id: 'b' };
    const c = { id: 'c' };
    const [items, setItems] = createSignal([a, b]);
    const view = mount(mode, log, () => (
      <For each={items()}>{(item) => <Obj name={item.id} log={log} />}</For>
    ));
    flush();
    const [objectA, objectB] = view.root.children;
    expect(getChildNames(view.root)).toEqual(['a', 'b']);

    log.length = 0;
    setItems([b, c, a]);
    flush();
    expect(log).toEqual(['name c', 'add c to root']);
    expect(getChildNames(view.root)).toEqual(['b', 'c', 'a']);
    expect(view.root.children).toEqual([objectB, view.root.children[1], objectA]);

    log.length = 0;
    setItems([c]);
    flush();
    expect(getChildNames(view.root)).toEqual(['c']);
    expect(log).toEqual(['dispose b', 'dispose a', 'remove b from root', 'remove a from root']);
    view.dispose();
  });

  it('adds, removes and keeps items with For keyed by a function', () => {
    const log: string[] = [];
    const [items, setItems] = createSignal([
      { id: 'a', name: 'a' },
      { id: 'b', name: 'b' },
    ]);
    const view = mount(mode, log, () => (
      <For each={items()} keyed={(item) => item.id}>
        {(item) => <Obj name={item().name} log={log} />}
      </For>
    ));
    flush();
    const [objectA] = view.root.children;

    // New item objects with the same key keep the object and update its prop.
    log.length = 0;
    setItems([
      { id: 'a', name: 'a2' },
      { id: 'c', name: 'c' },
    ]);
    flush();
    expect(view.root.children[0]).toBe(objectA);
    expect(getChildNames(view.root)).toEqual(['a2', 'c']);
    // No `dispose a` and no `add a2 to root`: the keyed object stays and only its prop changes.
    expect(log).toEqual(['name c', 'dispose b', 'name a2', 'remove b from root', 'add c to root']);
    view.dispose();
  });

  it('attaches the Loading fallback while a bound prop is pending, then swaps in the configured content in one update', async () => {
    const log: string[] = [];
    const data = createDeferred<string>();
    const view = mount(mode, log, () => {
      const name = createMemo(async () => data.promise);
      return (
        <Loading fallback={<Obj name="fallback" log={log} />}>
          <Obj name={name()} log={log} />
          <Obj name="sibling" log={log} />
        </Loading>
      );
    });
    await settle();
    expect(getChildNames(view.root)).toEqual(['fallback']);

    log.length = 0;
    view.applies.length = 0;
    data.resolve('model');
    await settle();
    expect(getChildNames(view.root)).toEqual(['model', 'sibling']);
    // Exactly one root apply after the data lands, so no state such as `[]` or `['model']`
    // alone is ever seen.
    expect(view.applies).toEqual([['model', 'sibling']]);
    // One reconcile: the fallback goes and both content objects come in, already configured.
    // The fallback's owner is disposed before the reconcile takes it off the root.
    expect(log).toEqual([
      'dispose fallback',
      'name model',
      'remove fallback from root',
      'add model to root',
      'add sibling to root',
    ]);
    view.dispose();
  });

  it('runs owner cleanups child first, then takes objects off their parents, on dispose', () => {
    const log: string[] = [];
    const view = mount(mode, log, () => (
      <Obj name="a" log={log}>
        <Obj name="a1" log={log} />
      </Obj>
    ));
    flush();

    log.length = 0;
    view.dispose();
    expect(log).toEqual(['dispose a1', 'dispose a', 'remove a1 from a', 'remove a from root']);
  });
});
