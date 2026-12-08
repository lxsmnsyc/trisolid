/**
 * Copy of the `?three` import sample in the "Vite plugin" section of
 * `packages/trisolid/README.md`. It is not a test file: the imports need the plugin, so vitest does
 * not run it and `tsc --noEmit` only type-checks it, with the types from `vite-env.d.ts`.
 */
// The samples are written for users, so they skip the return types.
/* oxlint-disable typescript/explicit-function-return-type, typescript/explicit-module-boundary-types */
import { Mesh, MeshStandardMaterial, Primitive, useLoader } from '../../src/index';
import floor from './floor.jpg?three';
import part from './part.stl?three';
import robot from './robot.glb?three';

export function Robot() {
  const gltf = useLoader(robot);
  return <Primitive object={gltf().scene} />;
}

useLoader.preload(robot);

// The handle types come from the extension.
export function Part() {
  const geometry = useLoader(part);
  const texture = useLoader(floor);
  return (
    <Mesh geometry={geometry()}>
      <MeshStandardMaterial map={texture()} />
    </Mesh>
  );
}
