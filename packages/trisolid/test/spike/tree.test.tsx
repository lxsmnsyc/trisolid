import type { JSX } from '@solidjs/web';
import { For, Show, children, createSignal, flush } from 'solid-js';
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { Leaf, Node, ParentContext, getChildNames, mountScene, useObject } from './scene';

function createRootObject(): Object3D {
  const root = new Object3D();
  root.name = 'root';
  return root;
}

/** Resolves its children with `children()` before it provides itself as their parent. */
function ResolvingNode(props: {
  name: string;
  log: string[];
  children?: JSX.Element;
}): JSX.Element {
  const object = useObject(props.name, props.log);
  const resolved = children(() => props.children);
  return <ParentContext value={object}>{resolved()}</ParentContext>;
}

/**
 * Orders the adds and removes of one flush as the attach mode does. Body and render-effect
 * attach run the adds first. Effect attach runs the cleanups first, then the new applies.
 */
function orderSwap(attach: string, adds: string[], removes: string[]): string[] {
  return attach === 'effect' ? [...removes, ...adds] : [...adds, ...removes];
}

/** Resolves its children with `children()` inside the provider it gives them. */
function ResolvedChildren(props: { children?: JSX.Element }): JSX.Element {
  const resolved = children(() => props.children);
  return <>{resolved()}</>;
}

/** Provides itself as the parent, then resolves its children with `children()` under it. */
function InnerResolvingNode(props: {
  name: string;
  log: string[];
  children?: JSX.Element;
}): JSX.Element {
  const object = useObject(props.name, props.log);
  return (
    <ParentContext value={object}>
      <ResolvedChildren>{props.children}</ResolvedChildren>
    </ParentContext>
  );
}

describe('root that discards the result', () => {
  it('creates no children when nothing reads the provider result', () => {
    const log: string[] = [];
    const root = createRootObject();
    const dispose = mountScene(root, () => <Leaf name="a" log={log} />, 'discard');
    flush();
    expect(log).toEqual([]);
    expect(root.children).toHaveLength(0);
    dispose();
  });

  // The provider returns lazy memos. `Show` inside it is never created, so neither branch
  // runs, whatever the condition. Only a tracked read of the result creates the tree.
  it('creates no children with Show inside a provider when nothing reads the result', () => {
    const log: string[] = [];
    const root = createRootObject();
    const [visible, setVisible] = createSignal(true);
    const dispose = mountScene(
      root,
      () => (
        <Node name="a" log={log}>
          <Show when={visible()} fallback={<Leaf name="off" log={log} />}>
            <Leaf name="on" log={log} />
          </Show>
        </Node>
      ),
      'discard',
    );
    flush();
    setVisible(false);
    flush();
    expect(log).toEqual([]);
    expect(root.children).toHaveLength(0);
    dispose();
  });
});

const cases = [
  ['children', 'body'],
  ['render-effect', 'body'],
  ['children', 'effect'],
  ['children', 'render-effect'],
] as const;

describe.each(cases)('root mode %s, attach in %s', (mode, attach) => {
  it('attaches nested children to the right parent', () => {
    const log: string[] = [];
    const root = createRootObject();
    const dispose = mountScene(
      root,
      () => (
        <>
          <Node name="a" log={log} attach={attach}>
            <Leaf name="a1" log={log} attach={attach} />
            <Node name="a2" log={log} attach={attach}>
              <Leaf name="a2x" log={log} attach={attach} />
            </Node>
          </Node>
          <Leaf name="b" log={log} attach={attach} />
        </>
      ),
      mode,
    );
    flush();

    // Siblings run before the children of the first sibling, because each provider reads
    // its children lazily, when the root flattens the result.
    expect(log).toEqual([
      'add a to root',
      'add b to root',
      'add a1 to a',
      'add a2 to a',
      'add a2x to a2',
    ]);
    const a = root.getObjectByName('a');
    const a2 = root.getObjectByName('a2');
    expect(getChildNames(root)).toEqual(['a', 'b']);
    expect(a && getChildNames(a)).toEqual(['a1', 'a2']);
    expect(a2 && getChildNames(a2)).toEqual(['a2x']);

    dispose();
  });

  it('removes children before their parent on dispose', () => {
    const log: string[] = [];
    const root = createRootObject();
    const dispose = mountScene(
      root,
      () => (
        <Node name="a" log={log} attach={attach}>
          <Leaf name="a1" log={log} attach={attach} />
          <Node name="a2" log={log} attach={attach}>
            <Leaf name="a2x" log={log} attach={attach} />
          </Node>
        </Node>
      ),
      mode,
    );
    flush();
    log.length = 0;

    dispose();
    expect(log).toEqual([
      'remove a2x from a2',
      'remove a2 from a',
      'remove a1 from a',
      'remove a from root',
    ]);
    expect(root.children).toHaveLength(0);
  });

  it('adds and removes a subtree with Show, child before parent', () => {
    const log: string[] = [];
    const root = createRootObject();
    const [visible, setVisible] = createSignal(false);
    const dispose = mountScene(
      root,
      () => (
        <Show when={visible()} fallback={<Leaf name="off" log={log} attach={attach} />}>
          <Node name="on" log={log} attach={attach}>
            <Leaf name="on1" log={log} attach={attach} />
          </Node>
        </Show>
      ),
      mode,
    );
    flush();
    expect(getChildNames(root)).toEqual(['off']);

    log.length = 0;
    setVisible(true);
    flush();
    expect(log).toEqual(
      orderSwap(attach, ['add on to root', 'add on1 to on'], ['remove off from root']),
    );
    expect(getChildNames(root)).toEqual(['on']);

    log.length = 0;
    setVisible(false);
    flush();
    expect(log).toEqual(
      orderSwap(attach, ['add off to root'], ['remove on1 from on', 'remove on from root']),
    );
    expect(getChildNames(root)).toEqual(['off']);

    dispose();
  });

  it('adds and removes keyed list items with For without recreating kept items', () => {
    const log: string[] = [];
    const root = createRootObject();
    const [items, setItems] = createSignal(['x', 'y']);
    const dispose = mountScene(
      root,
      () => <For each={items()}>{(item) => <Leaf name={item} log={log} attach={attach} />}</For>,
      mode,
    );
    flush();
    expect(getChildNames(root)).toEqual(['x', 'y']);

    log.length = 0;
    setItems(['y', 'z']);
    flush();
    expect(log).toEqual(orderSwap(attach, ['add z to root'], ['remove x from root']));
    expect(getChildNames(root)).toEqual(['y', 'z']);

    // A reorder moves nothing in the scene: kept objects stay in insertion order.
    log.length = 0;
    setItems(['z', 'y']);
    flush();
    expect(log).toEqual([]);
    expect(getChildNames(root)).toEqual(['y', 'z']);

    dispose();
    expect(root.children).toHaveLength(0);
  });

  it('adds and removes items with a For keyed by a function', () => {
    const log: string[] = [];
    const root = createRootObject();
    const [items, setItems] = createSignal([
      { id: 1, name: 'one' },
      { id: 2, name: 'two' },
    ]);
    const dispose = mountScene(
      root,
      () => (
        <For each={items()} keyed={(item) => item.id}>
          {(item) => <Leaf name={item().name} log={log} attach={attach} />}
        </For>
      ),
      mode,
    );
    flush();
    expect(getChildNames(root)).toEqual(['one', 'two']);

    // A new object with the same key keeps the item.
    log.length = 0;
    setItems([
      { id: 2, name: 'two' },
      { id: 3, name: 'three' },
    ]);
    flush();
    expect(log).toEqual(orderSwap(attach, ['add three to root'], ['remove one from root']));

    dispose();
  });
});

describe('children() inside a 3D component', () => {
  it('creates the children under the wrong parent when called outside the provider', () => {
    const log: string[] = [];
    const root = createRootObject();
    const dispose = mountScene(
      root,
      () => (
        <ResolvingNode name="a" log={log}>
          <Leaf name="a1" log={log} />
        </ResolvingNode>
      ),
      'children',
    );
    flush();
    expect(log).toEqual(['add a to root', 'add a1 to root']);
    dispose();
  });

  it('creates the children under the right parent when called inside the provider', () => {
    const log: string[] = [];
    const root = createRootObject();
    const [visible, setVisible] = createSignal(true);
    const dispose = mountScene(
      root,
      () => (
        <InnerResolvingNode name="a" log={log}>
          <Leaf name="a1" log={log} />
          <Show when={visible()}>
            <Leaf name="a2" log={log} />
          </Show>
        </InnerResolvingNode>
      ),
      'children',
    );
    flush();
    expect(log).toEqual(['add a to root', 'add a1 to a', 'add a2 to a']);

    // The resolved children stay reactive.
    log.length = 0;
    setVisible(false);
    flush();
    expect(log).toEqual(['remove a2 from a']);
    dispose();
  });
});
