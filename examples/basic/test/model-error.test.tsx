import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, renderCanvas } from 'trisolid/testing';
import { Scene } from '../src/Scene';

afterEach(cleanup);

// This test has its own file. In the same file as tests that unmount a scene while the model
// is still loading, the failed load never reached `<Errored>`.
it('shows the red fallback when the model fails to load', async () => {
  // jsdom cannot fetch `/triangle.gltf`, so the load fails.
  const view = renderCanvas(() => <Scene animate />);
  await vi.waitFor(() => {
    expect(view.scene.getObjectByName('error-fallback')).toBeDefined();
  });
  expect(view.scene.getObjectByName('fallback')).toBeUndefined();
});
