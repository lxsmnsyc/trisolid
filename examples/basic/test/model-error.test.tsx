import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, renderCanvas } from 'trisolid/testing';
import { Scene } from '../src/Scene';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('shows the red fallback when the model fails to load', async () => {
  // Fail the load with a mock. A real failed fetch in jsdom leaves a stale entry in three's
  // FileLoader, so a second load of the same URL never settles. See
  // docs/roadmaps/v1/nodes/diagnose-loader-unmount/outcome.md.
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValue(new Error('load failed'));
  const view = renderCanvas(() => <Scene animate />);
  await vi.waitFor(() => {
    expect(view.scene.getObjectByName('error-fallback')).toBeDefined();
  });
  expect(view.scene.getObjectByName('fallback')).toBeUndefined();
});
