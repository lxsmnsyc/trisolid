import { For, children, createRoot, createSignal, flush } from 'solid-js';
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { syncChildren } from '../../src/core/sync-children';

const SIZE = 1000;
const CHANGES = 1000;

// Each test does 1,000 flushes on 1,000 children. That takes 0.2 to 0.9 s idle, so the 5 s
// default leaves too little room on a loaded machine. The 20 s bound inside each test stays.
const TEST_TIMEOUT = 30_000;

/** Mounts `SIZE` children under one parent and returns the list setter. */
function mountList(): {
  parent: Object3D;
  setKeys: (keys: number[]) => void;
  dispose: () => void;
} {
  const parent = new Object3D();
  const [keys, setKeys] = createSignal<number[]>(Array.from({ length: SIZE }, (_, i) => i));
  const objects = new Map<number, Object3D>();
  const dispose = createRoot((done) => {
    const resolved = children(() => (
      <For each={keys()}>
        {(key) => {
          let object = objects.get(key);
          if (!object) {
            object = new Object3D();
            objects.set(key, object);
          }
          return object;
        }}
      </For>
    ));
    syncChildren(parent, resolved);
    return done;
  });
  return {
    parent,
    setKeys: (next) => {
      setKeys(next);
    },
    dispose,
  };
}

/** Prints a timing line. The numbers go into the core-runtime outcome. */
function report(line: string): void {
  // oxlint-disable-next-line no-console
  console.info(line);
}

/** Runs `change` `CHANGES` times with a flush after each, and returns the total time in ms. */
function timeChanges(change: (keys: number[], step: number) => number[]): number {
  const { parent, setKeys, dispose } = mountList();
  let keys = Array.from({ length: SIZE }, (_, i) => i);
  const start = performance.now();
  for (let step = 0; step < CHANGES; step++) {
    keys = change(keys, step);
    setKeys(keys);
    flush();
  }
  const total = performance.now() - start;
  expect(parent.children).toHaveLength(keys.length);
  dispose();
  return total;
}

// Times 1,000 single-item changes on a list of 1,000 children. The numbers are printed for
// the outcome. The bound only catches a change that makes a sync quadratic or worse.
describe('syncChildren timing', () => {
  it(
    'replaces one item 1,000 times on a list of 1,000',
    () => {
      const total = timeChanges((keys, step) => {
        const next = keys.slice();
        next[step % SIZE] = SIZE + step;
        return next;
      });
      report(`syncChildren replace x${CHANGES}: ${total.toFixed(1)} ms`);
      expect(total).toBeLessThan(20_000);
    },
    TEST_TIMEOUT,
  );

  it(
    'appends then removes one item 1,000 times on a list of 1,000',
    () => {
      const total = timeChanges((keys, step) =>
        step % 2 === 0 ? [...keys, SIZE + step] : keys.slice(0, -1),
      );
      report(`syncChildren append/remove x${CHANGES}: ${total.toFixed(1)} ms`);
      expect(total).toBeLessThan(20_000);
    },
    TEST_TIMEOUT,
  );

  it(
    'syncs alone: replaces one object 1,000 times in a resolved list of 1,000',
    () => {
      // No `For` and no `children()`: the signal holds the resolved array itself.
      const parent = new Object3D();
      const pool: Object3D[] = [];
      for (let i = 0; i < SIZE + CHANGES; i++) {
        pool.push(new Object3D());
      }
      const [list, setList] = createSignal(pool.slice(0, SIZE));
      const dispose = createRoot((done) => {
        syncChildren(parent, list);
        return done;
      });

      let current = list();
      const start = performance.now();
      for (let step = 0; step < CHANGES; step++) {
        current = current.slice();
        current[step % SIZE] = pool[SIZE + step];
        setList(current);
        flush();
      }
      const total = performance.now() - start;
      report(`syncChildren alone replace x${CHANGES}: ${total.toFixed(1)} ms`);
      expect(parent.children).toEqual(current);
      dispose();
      expect(total).toBeLessThan(20_000);
    },
    TEST_TIMEOUT,
  );

  it(
    'moves one item to the front 1,000 times on a list of 1,000',
    () => {
      const total = timeChanges((keys) => [keys.at(-1) ?? 0, ...keys.slice(0, -1)]);
      report(`syncChildren move x${CHANGES}: ${total.toFixed(1)} ms`);
      expect(total).toBeLessThan(20_000);
    },
    TEST_TIMEOUT,
  );
});
