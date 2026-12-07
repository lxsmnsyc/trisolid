import { afterEach, expect, it } from 'vitest';
import { InstancedMesh, Mesh, MeshStandardMaterial, PerspectiveCamera } from 'three';
import { cleanup, click, firePointer, renderCanvas } from 'trisolid/testing';
import { Scene } from '../src/Scene';

afterEach(cleanup);

it('spins, hovers and grows the box, and draws the balls', () => {
  const view = renderCanvas(() => <Scene animate />, { frameloop: 'demand' });

  // The box spins with `useTime`.
  view.advance(60, 1 / 60);
  const box = view.scene.getObjectByName('box');
  if (!(box instanceof Mesh) || !(box.material instanceof MeshStandardMaterial)) {
    throw new Error('the box is missing');
  }
  expect(box.rotation.x).toBeCloseTo(1);

  // A hover turns it pink, and moving away turns it orange again.
  expect(box.material.color.getHexString()).toBe('ffa500');
  firePointer(view, 'pointermove', box.position);
  expect(box.material.color.getHexString()).toBe('ff69b4');
  firePointer(view, 'pointermove', { ndc: [0.95, 0.95] });
  expect(box.material.color.getHexString()).toBe('ffa500');

  // A click grows it, with no `advance` in between.
  click(view, box.position);
  expect(box.scale.x).toBe(1.5);

  // A click on a ball removes it.
  const balls = view.scene.children.filter((child) => child.name === 'ball');
  expect(balls).toHaveLength(4);
  click(view, balls[0].position);
  const rest = view.scene.children.filter((child) => child.name === 'ball');
  expect(rest).toHaveLength(3);
});

it('makes the scene camera the default camera', () => {
  const view = renderCanvas(() => <Scene animate />);
  const camera = view.state.camera;
  // The scene's own camera, not the canvas default.
  expect(camera).toBeInstanceOf(PerspectiveCamera);
  expect(camera.parent).toBe(view.scene);
  expect(camera.position.z).toBe(7);
});

it('draws the field as one InstancedMesh of 64 instances', () => {
  const view = renderCanvas(() => <Scene animate />);
  let count = 0;
  let instanced = 0;
  view.scene.traverse((object) => {
    if (object instanceof InstancedMesh) {
      instanced += 1;
      count = object.count;
    }
  });
  expect(instanced).toBe(1);
  expect(count).toBe(64);
});
