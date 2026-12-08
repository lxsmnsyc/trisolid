// height: 320
import { createSignal } from 'solid-js';
import {
  AmbientLight,
  BoxGeometry,
  Canvas,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  useTime,
} from 'trisolid';

function SpinningBox() {
  const time = useTime();
  const [hovered, setHovered] = createSignal(false);
  return (
    <Mesh
      rotation={[0, time(), 0]}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <BoxGeometry args={[1, 1, 1]} />
      <MeshStandardMaterial color={hovered() ? 'hotpink' : 'orange'} />
    </Mesh>
  );
}

export default function FirstScene() {
  return (
    <Canvas gl={{ alpha: true }} camera={{ position: [0, 2, 5], fov: 50, lookAt: [0, 0, 0] }}>
      <AmbientLight intensity={0.3} />
      <DirectionalLight position={[5, 5, 5]} />
      <SpinningBox />
    </Canvas>
  );
}
