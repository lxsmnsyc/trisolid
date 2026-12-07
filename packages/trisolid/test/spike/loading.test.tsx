import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import {
  Errored,
  Loading,
  Show,
  createEffect,
  createMemo,
  createRoot,
  createSignal,
  flush,
  resetErrorHalt,
} from 'solid-js';
import { Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttachMode, ResultMode } from './scene';
import {
  FakeCanvas,
  Leaf,
  Node,
  SuspendingLeaf,
  TrackedLeaf,
  getChildNames,
  mountScene,
} from './scene';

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

function createRootObject(): Object3D {
  const root = new Object3D();
  root.name = 'root';
  return root;
}

/** Waits for pending promises and the flush they schedule. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}

/** Gates the content on the async value with `Show`, so the read is tracked. */
function ShowModel(props: { data: Promise<string>; log: string[] }): JSX.Element {
  const name = createMemo(async () => props.data);
  return (
    <Loading fallback={<Leaf name="fallback" log={props.log} />}>
      <Show when={name()}>
        {(value) => (
          <Node name={value()} log={props.log}>
            <Leaf name="inner" log={props.log} />
          </Node>
        )}
      </Show>
    </Loading>
  );
}

/** Passes the async value as a prop that the child reads only in an effect compute. */
function TrackedModel(props: {
  data: Promise<string>;
  log: string[];
  attach: AttachMode;
}): JSX.Element {
  const name = createMemo(async () => props.data);
  return (
    <Loading fallback={<Leaf name="fallback" log={props.log} />}>
      <TrackedLeaf id="model" name={name()} log={props.log} attach={props.attach} />
      <TrackedLeaf id="sibling" name="static" log={props.log} attach={props.attach} />
    </Loading>
  );
}

/** A pending `Show` beside a sibling that attaches by `attach`. */
function SiblingModel(props: {
  data: Promise<string>;
  log: string[];
  attach: AttachMode;
}): JSX.Element {
  const name = createMemo(async () => props.data);
  return (
    <Loading fallback={<Leaf name="fallback" log={props.log} />}>
      <Show when={name()}>{(value) => <Leaf name={value()} log={props.log} />}</Show>
      <TrackedLeaf id="sibling" name="static" log={props.log} attach={props.attach} />
    </Loading>
  );
}

/** Passes the async value to a child that returns a function reading it. */
function SuspendingModel(props: {
  data: Promise<string>;
  log: string[];
  result: ResultMode;
}): JSX.Element {
  const name = createMemo(async () => props.data);
  return (
    <Loading fallback={<Leaf name="fallback" log={props.log} />}>
      <SuspendingLeaf id="model" name={name()} log={props.log} result={props.result} />
      <SuspendingLeaf id="sibling" name="static" log={props.log} result={props.result} />
    </Loading>
  );
}

/** Reads the async value in a child body with no `Errored` above it. */
function UncaughtBodyReadModel(props: { data: Promise<string>; log: string[] }): JSX.Element {
  const name = createMemo(async () => props.data);
  return (
    <Loading fallback={<Leaf name="fallback" log={props.log} />}>
      <Leaf name={name()} log={props.log} />
    </Loading>
  );
}

/** Passes the async value as a prop that the child reads in its body. */
function BodyReadModel(props: { data: Promise<string>; log: string[] }): JSX.Element {
  const name = createMemo(async () => props.data);
  return (
    <Errored
      fallback={(error) => {
        props.log.push(`error ${String(error())}`);
        return <Leaf name="error" log={props.log} />;
      }}
    >
      <Loading fallback={<Leaf name="fallback" log={props.log} />}>
        <Leaf name={name()} log={props.log} />
      </Loading>
    </Errored>
  );
}

/** Returns a function that counts each time its parent reads it. It renders nothing. */
function SiblingProbe(props: { counter: { runs: number } }): JSX.Element {
  const { counter } = props;
  function countRead(): undefined {
    counter.runs++;
    return undefined;
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return countRead as unknown as JSX.Element;
}

function sortNames(names: string[]): string[] {
  return [...names].sort();
}

// An uncaught pending read in a component body halts the reactive system for later tests.
afterEach(() => {
  resetErrorHalt();
});

describe.each(['children', 'render-effect'] as const)('Loading with root mode %s', (mode) => {
  it('attaches the fallback, then the Show-gated content after the data resolves', async () => {
    const log: string[] = [];
    const root = createRootObject();
    const data = createDeferred<string>();
    const dispose = mountScene(root, () => <ShowModel data={data.promise} log={log} />, mode);
    flush();
    expect(log).toEqual(['add fallback to root']);
    expect(getChildNames(root)).toEqual(['fallback']);

    log.length = 0;
    data.resolve('model');
    await settle();
    expect(log).toEqual(['add model to root', 'add inner to model', 'remove fallback from root']);
    expect(getChildNames(root)).toEqual(['model']);

    log.length = 0;
    dispose();
    expect(log).toEqual(['remove inner from model', 'remove model from root']);
    expect(root.children).toHaveLength(0);
  });

  // A pending read only in an effect compute does not make the boundary pending.
  // The fallback never shows, and every child attaches at once in every attach mode.
  it.each(['body', 'effect', 'render-effect'] as const)(
    'never shows the fallback when the only pending read is in an effect compute (attach in %s)',
    async (attach) => {
      const log: string[] = [];
      const root = createRootObject();
      const data = createDeferred<string>();
      const dispose = mountScene(
        root,
        () => <TrackedModel data={data.promise} log={log} attach={attach} />,
        mode,
      );
      flush();
      expect(log).toEqual(['add model to root', 'add sibling to root', 'name sibling = static']);

      log.length = 0;
      data.resolve('loaded');
      await settle();
      expect(log).toEqual(['name model = loaded']);
      expect(getChildNames(root)).toEqual(['loaded', 'static']);

      dispose();
    },
  );

  // A pending Show makes the boundary pending. Effects under it are held until it resolves,
  // so only an object attached in `createEffect` apply stays out of the scene with the fallback.
  it.each([
    {
      attach: 'body',
      pending: ['add sibling to root', 'add fallback to root'],
      resolved: ['add loaded to root', 'remove fallback from root', 'name sibling = static'],
    },
    {
      attach: 'render-effect',
      pending: ['add sibling to root', 'add fallback to root'],
      resolved: ['add loaded to root', 'remove fallback from root', 'name sibling = static'],
    },
    {
      attach: 'effect',
      pending: ['add fallback to root'],
      resolved: [
        'add loaded to root',
        'remove fallback from root',
        'add sibling to root',
        'name sibling = static',
      ],
    },
  ] as const)(
    'attaches a sibling of a pending Show in $attach as recorded',
    async ({ attach, pending, resolved }) => {
      const log: string[] = [];
      const root = createRootObject();
      const data = createDeferred<string>();
      const dispose = mountScene(
        root,
        () => <SiblingModel data={data.promise} log={log} attach={attach} />,
        mode,
      );
      flush();
      expect(log).toEqual(pending);

      log.length = 0;
      data.resolve('loaded');
      await settle();
      expect(log).toEqual(resolved);
      expect(sortNames(getChildNames(root))).toEqual(['loaded', 'static']);

      dispose();
      expect(root.children).toHaveLength(0);
    },
  );

  it.each(['accessor', 'memo'] as const)(
    'holds every child when a child returns a %s that reads the pending prop',
    async (result) => {
      const log: string[] = [];
      const root = createRootObject();
      const data = createDeferred<string>();
      const dispose = mountScene(
        root,
        () => <SuspendingModel data={data.promise} log={log} result={result} />,
        mode,
      );
      flush();
      expect(log).toEqual(['add fallback to root']);

      log.length = 0;
      data.resolve('loaded');
      await settle();
      // The held effects all run in one flush, but not in creation order: the name of
      // `model` lands before its attach.
      expect(log).toEqual([
        'remove fallback from root',
        'name model = loaded',
        'add model to root',
        'add sibling to root',
        'name sibling = static',
      ]);
      expect(getChildNames(root)).toEqual(['loaded', 'static']);

      dispose();
      expect(root.children).toHaveLength(0);
    },
  );

  // Option (a) returns a bare function. The parent provider flattens it, so every prop
  // change re-runs the provider's flatten, which calls every sibling's result again.
  // Option (a') returns a memo whose value stays `undefined`, so nothing above it re-runs.
  // With two children the flattened value is a new array each time, so the root re-runs too.
  it.each([
    { result: 'accessor', siblingRuns: 60, rootRuns: 60 },
    { result: 'memo', siblingRuns: 0, rootRuns: 0 },
  ] as const)(
    'counts $rootRuns root runs and $siblingRuns sibling reads for 60 position changes with a $result',
    ({ result, siblingRuns, rootRuns }) => {
      const log: string[] = [];
      const root = createRootObject();
      const rootCounter = { runs: 0 };
      const siblingCounter = { runs: 0 };
      const [position, setPosition] = createSignal(0);
      const dispose = mountScene(
        root,
        () => (
          <>
            <SuspendingLeaf
              id="model"
              name="model"
              position={position()}
              log={log}
              result={result}
            />
            <SiblingProbe counter={siblingCounter} />
          </>
        ),
        mode,
        rootCounter,
      );
      flush();
      rootCounter.runs = 0;
      siblingCounter.runs = 0;

      for (let i = 1; i <= 60; i++) {
        setPosition(i);
        flush();
      }
      expect(root.children[0]?.position.x).toBe(60);
      expect(siblingCounter.runs).toBe(siblingRuns);
      expect(rootCounter.runs).toBe(rootRuns);

      dispose();
    },
  );

  it('routes a pending read in a component body to Errored, not Loading', async () => {
    const log: string[] = [];
    const root = createRootObject();
    const data = createDeferred<string>();
    const dispose = mountScene(root, () => <BodyReadModel data={data.promise} log={log} />, mode);
    flush();
    expect(log).toHaveLength(2);
    expect(log[0]).toContain('PENDING_ASYNC_UNTRACKED_READ');
    expect(log[1]).toBe('add error to root');
    data.resolve('late');
    await settle();
    expect(getChildNames(root)).not.toContain('late');
    dispose();
  });
});

describe('pending read in a component body without Errored', () => {
  it('halts the reactive system in the dev build', () => {
    const log: string[] = [];
    const root = createRootObject();
    const data = createDeferred<string>();
    // The halt hands its cause to `reportError` as well as throwing it. Catch both.
    const reported = vi.spyOn(globalThis, 'reportError').mockImplementation(() => undefined);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let thrown: unknown;
    try {
      mountScene(root, () => <UncaughtBodyReadModel data={data.promise} log={log} />, 'children');
      flush();
    } catch (error) {
      thrown = error;
    }
    expect(String(thrown)).toContain('PENDING_ASYNC_UNTRACKED_READ');
    expect(String(reported.mock.calls[0]?.[0])).toContain('PENDING_ASYNC_UNTRACKED_READ');
    expect(String(logged.mock.calls[0]?.[0])).toContain('REACTIVITY_HALTED');
    reported.mockRestore();
    logged.mockRestore();

    // A root created after the halt never runs its effects.
    const applied: number[] = [];
    const [count, setCount] = createSignal(0);
    const dispose = createRoot((done) => {
      createEffect(
        () => count(),
        (value) => {
          applied.push(value);
        },
      );
      return done;
    });
    setCount(1);
    flush();
    expect(applied).toEqual([]);
    dispose();
  });
});

describe('Loading under render() through a Canvas stand-in', () => {
  it('attaches the fallback, then the Show-gated content after the data resolves', async () => {
    const log: string[] = [];
    const root = createRootObject();
    const element = document.createElement('div');
    const data = createDeferred<string>();
    const dispose = render(
      () => (
        <FakeCanvas root={root}>
          <ShowModel data={data.promise} log={log} />
        </FakeCanvas>
      ),
      element,
    );
    expect(log).toEqual(['add fallback to root']);
    expect(element.innerHTML).toBe('<div></div>');

    log.length = 0;
    data.resolve('model');
    await settle();
    expect(log).toEqual(['add model to root', 'add inner to model', 'remove fallback from root']);

    log.length = 0;
    dispose();
    expect(log).toEqual(['remove inner from model', 'remove model from root']);
  });

  it('holds every child when a child returns a memo that reads the pending prop', async () => {
    const log: string[] = [];
    const root = createRootObject();
    const element = document.createElement('div');
    const data = createDeferred<string>();
    const dispose = render(
      () => (
        <FakeCanvas root={root}>
          <SuspendingModel data={data.promise} log={log} result="memo" />
        </FakeCanvas>
      ),
      element,
    );
    expect(log).toEqual(['add fallback to root']);

    log.length = 0;
    data.resolve('loaded');
    await settle();
    expect(getChildNames(root)).toEqual(['loaded', 'static']);
    expect(log).not.toContain('add fallback to root');
    dispose();
  });
});
