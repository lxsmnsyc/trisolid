// height: 320
import { Show, createSignal } from 'solid-js';
import {
  AmbientLight,
  BoxGeometry,
  Canvas,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  useFrame,
  useTime,
} from 'trisolid';

function FrameCounter(props: { onFrame: () => void }) {
  useFrame(() => props.onFrame());
  return null;
}

function Spinning() {
  const time = useTime();
  return (
    <Mesh position={[1.5, 0, 0]} rotation={[time(), time() * 0.7, 0]}>
      <BoxGeometry />
      <MeshStandardMaterial color="skyblue" />
    </Mesh>
  );
}

export default function DemandMode() {
  const [frames, setFrames] = createSignal(0);
  const [animated, setAnimated] = createSignal(false);
  const [hot, setHot] = createSignal(false);
  return (
    <div class="demo-stage">
      <Canvas
        frameloop="demand"
        gl={{ alpha: true }}
        camera={{ position: [0, 1.5, 5], fov: 50, lookAt: [0, 0, 0] }}
      >
        <AmbientLight intensity={0.4} />
        <DirectionalLight position={[5, 5, 5]} />
        <FrameCounter onFrame={() => setFrames((count) => count + 1)} />
        <Mesh position={[-1.5, 0, 0]} onClick={() => setHot((value) => !value)}>
          <BoxGeometry />
          <MeshStandardMaterial color={hot() ? 'hotpink' : 'orange'} />
        </Mesh>
        <Show when={animated()}>
          <Spinning />
        </Show>
      </Canvas>
      <div class="demo-controls">
        <button
          type="button"
          class="button"
          data-size="sm"
          onClick={() => setAnimated((value) => !value)}
        >
          {animated() ? 'Stop animation' : 'Start animation'}
        </button>
        <output class="demo-output">{frames()} frames</output>
      </div>
    </div>
  );
}
