// height: 320
import type { JSX } from '@solidjs/web';
import { createSignal } from 'solid-js';
import {
  AmbientLight,
  BoxGeometry,
  Canvas,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'trisolid';

function getColor(selected: boolean, hovered: boolean) {
  if (selected) {
    return 'hotpink';
  }
  return hovered ? 'gold' : 'orange';
}

function Shape(props: {
  x: number;
  selected: boolean;
  onSelect: () => void;
  children: JSX.Element;
}) {
  const [hovered, setHovered] = createSignal(false);
  return (
    <Mesh
      position={[props.x, 0, 0]}
      scale={props.selected ? 1.3 : 1}
      onClick={(event) => {
        event.stopPropagation();
        props.onSelect();
      }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {props.children}
      <MeshStandardMaterial color={getColor(props.selected, hovered())} />
    </Mesh>
  );
}

export default function PointerEvents() {
  const [selected, setSelected] = createSignal<number>();
  return (
    <Canvas
      gl={{ alpha: true }}
      camera={{ position: [0, 1, 6], fov: 50, lookAt: [0, 0, 0] }}
      onPointerMissed={() => setSelected(undefined)}
    >
      <AmbientLight intensity={0.4} />
      <DirectionalLight position={[5, 5, 5]} />
      <Shape x={-2} selected={selected() === 0} onSelect={() => setSelected(0)}>
        <BoxGeometry />
      </Shape>
      <Shape x={0} selected={selected() === 1} onSelect={() => setSelected(1)}>
        <SphereGeometry args={[0.7, 32, 16]} />
      </Shape>
      <Shape x={2} selected={selected() === 2} onSelect={() => setSelected(2)}>
        <TorusGeometry args={[0.5, 0.2, 16, 48]} />
      </Shape>
    </Canvas>
  );
}
