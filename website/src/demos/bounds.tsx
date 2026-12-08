// height: 320
import { For, createSignal } from 'solid-js';
import {
  AmbientLight,
  Canvas,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'trisolid';
import { Bounds, useBounds } from 'trisolid/extras/bounds';
import type { BoundsApi } from 'trisolid/extras/bounds';

// Hands the bounds API to code outside the canvas, such as a DOM button.
function ExposeBounds(props: { onReady: (api: BoundsApi) => void }) {
  props.onReady(useBounds());
  return null;
}

function getIndexes(count: number): number[] {
  const indexes: number[] = [];
  for (let index = 0; index < count; index++) {
    indexes.push(index);
  }
  return indexes;
}

export default function BoundsDemo() {
  const [count, setCount] = createSignal(1);
  let bounds: BoundsApi | undefined;
  return (
    <div class="demo-stage">
      <Canvas gl={{ alpha: true }} camera={{ position: [0, 0, 5], fov: 50 }}>
        <AmbientLight intensity={0.4} />
        <DirectionalLight position={[5, 5, 5]} />
        <Bounds margin={1.3}>
          <ExposeBounds onReady={(api) => (bounds = api)} />
          <For each={getIndexes(count())}>
            {(index) => (
              <Mesh position={[index * 2.5, 0, 0]}>
                <SphereGeometry args={[0.8, 32, 16]} />
                <MeshStandardMaterial color={index % 2 ? 'hotpink' : 'orange'} />
              </Mesh>
            )}
          </For>
        </Bounds>
      </Canvas>
      <div class="demo-controls">
        <button
          type="button"
          class="button"
          data-size="sm"
          onClick={() => setCount((value) => value + 1)}
        >
          Add
        </button>
        <button type="button" class="button" data-size="sm" onClick={() => bounds?.fit()}>
          Fit
        </button>
      </div>
    </div>
  );
}
