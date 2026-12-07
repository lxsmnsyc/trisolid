import type { JSX } from '@solidjs/web';
import { Errored, Loading, Show } from 'solid-js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  Primitive,
  asset,
  useLoader,
  useTime,
} from 'trisolid';

/** A one-triangle glTF written by hand for this example. It has no license limits. */
export const triangle = asset(GLTFLoader, '/triangle.gltf');

function SpinningTriangle(): JSX.Element {
  const gltf = useLoader(triangle);
  const time = useTime();
  return <Primitive object={gltf().scene} rotation={[0, time(), 0]} />;
}

function StillTriangle(): JSX.Element {
  const gltf = useLoader(triangle);
  return <Primitive object={gltf().scene} />;
}

/**
 * The triangle. A wireframe box stands in while it loads, and a red one if the load fails.
 * Without `<Errored>`, a failed load halts reactivity.
 */
export function Model(props: { animate?: boolean }): JSX.Element {
  return (
    <Errored
      fallback={
        <Mesh name="error-fallback">
          <BoxGeometry />
          <MeshBasicMaterial color="red" wireframe />
        </Mesh>
      }
    >
      <Loading
        fallback={
          <Mesh name="fallback">
            <BoxGeometry />
            <MeshBasicMaterial wireframe />
          </Mesh>
        }
      >
        <Show when={props.animate} fallback={<StillTriangle />}>
          <SpinningTriangle />
        </Show>
      </Loading>
    </Errored>
  );
}
