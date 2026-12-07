import type { JSX } from '@solidjs/web';
import {
  Loading,
  createEffect,
  createMemo,
  createRenderEffect,
  flush,
  resetErrorHalt,
  useContext,
} from 'solid-js';
import { Object3D } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { Leaf, ParentContext, getChildNames, mountScene } from './scene';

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

type EffectKind = 'effect' | 'render-effect';

/**
 * Returns nothing. Reads the pending memo only in the compute of one effect, then attaches
 * and names the object in that effect's apply.
 */
function EffectOnlyModel(props: {
  name: () => string;
  kind: EffectKind;
  log: string[];
}): JSX.Element {
  const parent = useContext(ParentContext);
  const object = new Object3D();
  const create = props.kind === 'effect' ? createEffect : createRenderEffect;
  create(
    () => props.name(),
    (name) => {
      object.name = name;
      parent.add(object);
      props.log.push(`add ${name}`);
      return () => {
        parent.remove(object);
        props.log.push(`remove ${name}`);
      };
    },
  );
  return null;
}

afterEach(() => {
  resetErrorHalt();
});

describe('a pending read only in an effect compute', () => {
  const expected = {
    // A user effect is not part of the render tree: the boundary never sees the pending read.
    effect: { whilePending: [], log: ['add model', 'remove model'] },
    // A render effect is: the boundary shows its fallback and holds the apply until the data lands.
    'render-effect': {
      whilePending: ['fallback'],
      log: ['add fallback to ', 'remove fallback from ', 'add model', 'remove model'],
    },
  };
  for (const kind of ['effect', 'render-effect'] as const) {
    it(`with ${kind}: matches the recorded fallback and attach order`, async () => {
      const root = new Object3D();
      const log: string[] = [];
      const data = createDeferred<string>();
      const dispose = mountScene(
        root,
        () => {
          const name = createMemo(async () => data.promise);
          return (
            <Loading fallback={<Leaf name="fallback" log={log} attach="effect" />}>
              <EffectOnlyModel name={name} kind={kind} log={log} />
            </Loading>
          );
        },
        'children',
      );
      await settle();
      const whilePending = getChildNames(root);

      data.resolve('model');
      await settle();
      const afterResolve = getChildNames(root);
      dispose();

      expect(whilePending).toEqual(expected[kind].whilePending);
      expect(afterResolve).toEqual(['model']);
      expect(log).toEqual(expected[kind].log);
    });
  }
});
