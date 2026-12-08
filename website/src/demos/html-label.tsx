// height: 320
import {
  AmbientLight,
  Canvas,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  useTime,
} from 'trisolid';
import { Html } from 'trisolid/extras/html';

function Orbiter() {
  const time = useTime();
  return (
    <Group rotation={[0, time(), 0]}>
      <Mesh position={[2, 0, 0]}>
        <SphereGeometry args={[0.3, 24, 16]} />
        <MeshStandardMaterial color="hotpink" />
        <Html center occlude zIndexRange={[10, 0]}>
          <span class="demo-label">Moon</span>
        </Html>
      </Mesh>
    </Group>
  );
}

export default function HtmlLabel() {
  return (
    <Canvas gl={{ alpha: true }} camera={{ position: [0, 2, 6], fov: 50, lookAt: [0, 0, 0] }}>
      <AmbientLight intensity={0.4} />
      <DirectionalLight position={[5, 5, 5]} />
      <Mesh>
        <SphereGeometry args={[1, 32, 16]} />
        <MeshStandardMaterial color="orange" />
      </Mesh>
      <Orbiter />
    </Canvas>
  );
}
