// height: 320
import {
  AmbientLight,
  BoxGeometry,
  Canvas,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'trisolid';
import { OrbitControls } from 'trisolid/extras/orbit-controls';

export default function OrbitDemo() {
  return (
    <Canvas
      frameloop="demand"
      gl={{ alpha: true }}
      camera={{ position: [3, 3, 5], fov: 50, lookAt: [0, 0, 0] }}
    >
      <AmbientLight intensity={0.4} />
      <DirectionalLight position={[5, 5, 5]} />
      <Mesh>
        <BoxGeometry />
        <MeshStandardMaterial color="orange" />
      </Mesh>
      <Mesh position={[2, 0, 0]}>
        <SphereGeometry args={[0.5, 32, 16]} />
        <MeshStandardMaterial color="hotpink" />
      </Mesh>
      <OrbitControls enableDamping />
    </Canvas>
  );
}
