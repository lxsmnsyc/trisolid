import type { JSX } from '@solidjs/web';
import { DEV, Errored, Loading, createMemo, flush } from 'solid-js';
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { Leaf, getChildNames, mountScene } from './scene';

function createRootObject(): Object3D {
  const root = new Object3D();
  root.name = 'root';
  return root;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}

/** Reads the async value in a child body, under `Loading`, with or without `Errored`. */
function BodyReadModel(props: {
  data: Promise<string>;
  log: string[];
  errored: boolean;
}): JSX.Element {
  const name = createMemo(async () => props.data);
  const content = (
    <Loading fallback={<Leaf name="fallback" log={props.log} />}>
      <Leaf name={name()} log={props.log} />
    </Loading>
  );
  if (!props.errored) {
    return content;
  }
  return (
    <Errored
      fallback={(error) => {
        props.log.push(`error ${String(error())}`);
        return <Leaf name="error" log={props.log} />;
      }}
    >
      {content}
    </Errored>
  );
}

describe('pending read in a component body, production build', () => {
  it('runs against the production build', () => {
    expect(DEV).toBeUndefined();
  });

  // The dev build throws `PENDING_ASYNC_UNTRACKED_READ` here. The production build has no
  // such check: the read suspends to `Loading`, and the component runs again after the data
  // resolves. `Errored` sees nothing.
  it.each([true, false])('suspends to Loading with Errored %s', async (errored) => {
    const log: string[] = [];
    const root = createRootObject();
    let resolve!: (value: string) => void;
    const data = new Promise<string>((done) => {
      resolve = done;
    });
    let thrown: unknown;
    let dispose = (): void => undefined;
    try {
      dispose = mountScene(
        root,
        () => <BodyReadModel data={data} log={log} errored={errored} />,
        'children',
      );
      flush();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeUndefined();
    expect(log).toEqual(['add fallback to root']);

    log.length = 0;
    resolve('late');
    await settle();
    expect(log).toEqual(['add late to root', 'remove fallback from root']);
    expect(getChildNames(root)).toEqual(['late']);
    dispose();
  });
});
