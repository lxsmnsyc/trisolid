import type { JSX } from '@solidjs/web';
import {
  children,
  createContext,
  createEffect,
  createMemo,
  createRenderEffect,
  createRoot,
  flatten,
  onCleanup,
  useContext,
} from 'solid-js';
import { Object3D } from 'three';

/** The `Object3D` that new children attach to. */
export const ParentContext = createContext<Object3D>();

/** Where a 3D component adds its object to the parent. */
export type AttachMode = 'body' | 'effect' | 'render-effect';

/**
 * Adds `object` to `parent` and removes it when the owner is disposed. `body` adds it now.
 * `effect` and `render-effect` add it in the apply phase of an effect with no reactive input.
 */
export function attachObject(
  parent: Object3D,
  object: Object3D,
  label: string,
  log: string[],
  mode: AttachMode,
): void {
  function attach(): () => void {
    parent.add(object);
    log.push(`add ${label} to ${parent.name}`);
    return () => {
      parent.remove(object);
      log.push(`remove ${label} from ${parent.name}`);
    };
  }

  if (mode === 'body') {
    onCleanup(attach());
  } else if (mode === 'effect') {
    createEffect(() => parent, attach);
  } else {
    createRenderEffect(() => parent, attach);
  }
}

/** Creates a named `Object3D` and attaches it to the parent from context. */
export function useObject(name: string, log: string[], mode: AttachMode = 'body'): Object3D {
  const parent = useContext(ParentContext);
  const object = new Object3D();
  object.name = name;
  attachObject(parent, object, name, log, mode);
  return object;
}

/** A 3D component with children: it provides its object as the parent of its children. */
export function Node(props: {
  name: string;
  log: string[];
  attach?: AttachMode;
  children?: JSX.Element;
}): JSX.Element {
  const object = useObject(props.name, props.log, props.attach);
  return <ParentContext value={object}>{props.children}</ParentContext>;
}

/** A 3D component with no children. It returns nothing. */
export function Leaf(props: { name: string; log: string[]; attach?: AttachMode }): JSX.Element {
  useObject(props.name, props.log, props.attach);
  return null;
}

/**
 * A 3D component that reads its `name` prop only in an effect compute, so the prop may be
 * async. `id` labels the log. `attach` picks where the object is added to the parent.
 */
export function TrackedLeaf(props: {
  id: string;
  name: string;
  log: string[];
  attach: AttachMode;
}): JSX.Element {
  const parent = useContext(ParentContext);
  const object = new Object3D();
  attachObject(parent, object, props.id, props.log, props.attach);

  // The prop is read in the compute phase, so a pending value is tracked.
  createEffect(
    () => props.name,
    (name) => {
      object.name = name;
      props.log.push(`name ${props.id} = ${name}`);
    },
  );

  return null;
}

/** What `SuspendingLeaf` returns: a bare accessor (option a) or a memo (option a'). */
export type ResultMode = 'accessor' | 'memo';

/**
 * Like `TrackedLeaf` with `effect` attach, but it returns a function that reads every prop.
 * The root reads that function in the boundary's tracked scope, so a pending prop makes the
 * nearest `Loading` pending. The function renders nothing.
 */
export function SuspendingLeaf(props: {
  id: string;
  name: string;
  position?: number;
  log: string[];
  result: ResultMode;
}): JSX.Element {
  const parent = useContext(ParentContext);
  const object = new Object3D();
  attachObject(parent, object, props.id, props.log, 'effect');

  // Apply each prop in its own split effect.
  createEffect(
    () => props.name,
    (name) => {
      object.name = name;
      props.log.push(`name ${props.id} = ${name}`);
    },
  );
  createEffect(
    () => props.position ?? 0,
    (x) => {
      object.position.x = x;
    },
  );

  // Read every prop that may be async, and render nothing. A memo stops the root from
  // re-running when a prop changes, because its value stays `undefined`.
  function readProps(): undefined {
    readValue(props.name);
    readValue(props.position);
    return undefined;
  }
  const result = props.result === 'memo' ? createMemo(readProps) : readProps;

  // `JSX.Element` excludes functions, so the result needs a cast, as Solid's own `Show`
  // and `For` results do.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return result as unknown as JSX.Element;
}

/** Reads a value only to track it. */
function readValue(_value: unknown): void {}

/** How the root treats the result of its children. */
export type RootMode = 'discard' | 'children' | 'render-effect';

/** Counts how often the root's tracked read runs. */
export interface RootCounter {
  runs: number;
}

/**
 * Evaluates `code` inside `ParentContext = root` and returns a dispose function.
 * `discard` drops the result unread, `children` reads it through `children()` in a
 * render effect, and `render-effect` reads it through `flatten()` in a render effect.
 */
export function mountScene(
  root: Object3D,
  code: () => JSX.Element,
  mode: RootMode,
  counter: RootCounter = { runs: 0 },
): () => void {
  return createRoot((dispose) => {
    const tree = <ParentContext value={root}>{code()}</ParentContext>;

    // Reading the result is what creates the children. The value itself is dropped.
    if (mode === 'children') {
      const resolved = children(() => tree);
      createRenderEffect(
        () => {
          counter.runs++;
          return resolved();
        },
        () => undefined,
      );
    } else if (mode === 'render-effect') {
      createRenderEffect(
        () => {
          counter.runs++;
          flatten(tree);
        },
        () => undefined,
      );
    }

    return dispose;
  });
}

/** A stand-in for `Canvas`: renders a div and reads its 3D children without inserting them. */
export function FakeCanvas(props: { root: Object3D; children?: JSX.Element }): JSX.Element {
  const resolved = children(() => (
    <ParentContext value={props.root}>{props.children}</ParentContext>
  ));
  createRenderEffect(
    () => resolved(),
    () => undefined,
  );
  return <div />;
}

/** Lists the names of an object's children, in order. */
export function getChildNames(object: Object3D): string[] {
  const names: string[] = [];
  for (const child of object.children) {
    names.push(child.name);
  }
  return names;
}
