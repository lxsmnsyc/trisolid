import type { JSX } from '@solidjs/web';
import { createSignal } from 'solid-js';
import { afterEach, describe, expect, it } from 'vitest';
import { BoxGeometry, Mesh, MeshBasicMaterial } from '../../src/index';
import type { Frameloop } from '../../src/index';
import { cleanup, click, renderCanvas } from '../../src/testing/index';

afterEach(cleanup);

describe('firePointer flush', () => {
  const modes: Frameloop[] = ['always', 'demand'];
  for (const frameloop of modes) {
    it(`applies a click handler's state change at once with frameloop ${frameloop}`, () => {
      function Grower(): JSX.Element {
        const [grown, setGrown] = createSignal(false);
        return (
          <Mesh
            name="grower"
            scale={grown() ? 1.5 : 1}
            onClick={() => {
              setGrown(true);
            }}
          >
            <BoxGeometry />
            <MeshBasicMaterial />
          </Mesh>
        );
      }

      const view = renderCanvas(() => <Grower />, {
        frameloop,
        camera: { position: [0, 0, 5] },
      });
      const mesh = view.scene.getObjectByName('grower')!;
      expect(mesh.scale.x).toBe(1);

      // No `advance` and no await: `click` itself flushes.
      click(view, [0, 0, 0]);
      expect(mesh.scale.x).toBe(1.5);
    });
  }
});
