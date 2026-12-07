import { For } from 'solid-js';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, renderCanvas } from '../helpers/render-canvas';
import { Box, Group } from './scene';

afterEach(() => {
  cleanup();
});

const MESHES = 500;
const MOVES = 1000;

/** Prints a timing line. The numbers go into the events outcome. */
function report(line: string): void {
  // oxlint-disable-next-line no-console
  console.info(line);
}

describe('pointermove timing', () => {
  it(`runs ${MOVES} pointermoves over ${MESHES} meshes under one Group with onClick`, () => {
    // A 25 x 20 grid of small boxes in front of the camera.
    const indexes = Array.from({ length: MESHES }, (_, index) => index);
    let clicks = 0;
    const view = renderCanvas(() => (
      <Group
        onClick={() => {
          clicks++;
        }}
      >
        <For each={indexes}>
          {(index) => (
            <Box
              position={[((index % 25) - 12) * 0.3, (Math.floor(index / 25) - 10) * 0.3, 0]}
              scale={0.2}
            />
          )}
        </For>
      </Group>
    ));
    view.scene.updateMatrixWorld();

    // Sweep the pointer over the canvas. Events go straight to the canvas, so the time holds
    // no matrix update from the test helper.
    const { width, height } = view.state.size;
    const canvas = view.state.canvas;
    const start = performance.now();
    for (let step = 0; step < MOVES; step++) {
      canvas.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: ((step * 37) % width) + 0.5,
          clientY: ((step * 13) % height) + 0.5,
        }),
      );
    }
    const total = performance.now() - start;

    expect(clicks).toBe(0);
    report(`${MOVES} pointermoves, ${MESHES} meshes: ${total.toFixed(1)} ms`);
  });
});
