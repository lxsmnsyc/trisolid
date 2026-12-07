import { For, createSignal, flush } from 'solid-js';
import type { InstancedMesh } from 'three';
import { Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Instance, Instances } from '../../src/primitives/instances';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const COUNT = 1000;
const IDS = Array.from({ length: COUNT }, (_, id) => id);

describe('Instances write batching', () => {
  it('writes each matrix once when one signal moves position, rotation and scale', () => {
    const [t, setT] = createSignal(1);
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={COUNT}
        ref={(value) => {
          mesh = value;
        }}
      >
        <For each={IDS}>
          {() => <Instance position={[t(), 0, 0]} rotation={[0, t(), 0]} scale={t() + 1} />}
        </For>
      </Instances>
    ));
    const target = mesh!;
    expect(target.count).toBe(COUNT);

    const compose = vi.spyOn(Object3D.prototype, 'updateMatrix');
    const setMatrix = vi.spyOn(target, 'setMatrixAt');
    const version = target.instanceMatrix.version;

    // Time ten changes, which includes the effects of all 3,000 props.
    const started = performance.now();
    for (let i = 0; i < 10; i++) {
      setT(2 + i);
      flush();
    }
    const elapsed = performance.now() - started;
    // oxlint-disable-next-line no-console
    console.info(`instances batch: 10 changes of ${COUNT} instances took ${elapsed.toFixed(1)}ms`);

    // Each change composes and writes every matrix once, and bumps the buffer once.
    expect(compose).toHaveBeenCalledTimes(COUNT * 10);
    expect(setMatrix).toHaveBeenCalledTimes(COUNT * 10);
    expect(target.instanceMatrix.version).toBe(version + 10);
  });

  it('clears the bounding sphere once per flush', () => {
    const [t, setT] = createSignal(1);
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance position={[t(), 0, 0]} />
        <Instance position={[t(), 1, 0]} />
      </Instances>
    ));
    const target = mesh!;
    target.computeBoundingSphere();
    expect(target.boundingSphere).not.toBeNull();

    setT(3);
    flush();
    expect(target.boundingSphere).toBeNull();
  });
});
