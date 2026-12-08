import type { JSX } from '@solidjs/web';
import { For, Loading, createSignal } from 'solid-js';
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Primitive,
  SphereGeometry,
  useTime,
} from 'trisolid';
import { Bounds } from 'trisolid/extras/bounds';
import { Center } from 'trisolid/extras/center';
import { Environment } from 'trisolid/extras/environment';
import { useGLTF } from 'trisolid/extras/gltf';
import { Html } from 'trisolid/extras/html';
import { OrbitControls } from 'trisolid/extras/orbit-controls';
import { PointerLockControls } from 'trisolid/extras/pointer-lock-controls';
import { useTexture } from 'trisolid/extras/texture';
import block from '../../../assets/solid-block.glb?three';
import grid from '../../../assets/grid.png?three';
import sky from '../../../assets/sky.hdr?three';
import SolidBlock from '../SolidBlock';
import readToken from '../read-token';

const TILT: [number, number, number] = [0.35, -0.6, 0];

/** A small deterministic generator, so a shuffle number gives the same scene each time. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

type Position = [number, number, number];

function createSpread(seed: number): Position[] {
  const random = createRandom(seed);
  const positions: Position[] = [];
  for (let index = 0; index < 3; index += 1) {
    positions.push([(random() - 0.5) * 11, (random() - 0.5) * 3, (random() - 0.5) * 1.5]);
  }
  return positions;
}

/** Three blocks scattered at random. `Bounds` moves the camera until all three fill the view. */
export function BoundsScene(props: { seed: number }): JSX.Element {
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={[0, 0, 8]} />
      <Bounds margin={1} observe>
        <For each={createSpread(props.seed)}>
          {(position) => <SolidBlock position={position} scale={0.6} rotation={TILT} />}
        </For>
      </Bounds>
    </>
  );
}

/** A block that sits off the origin, drawn as a wireframe, and the same block centered by `Center`. */
export function CenterScene(): JSX.Element {
  const muted = readToken('--muted', '#888888');
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={[0, 0, 16]} />
      <Mesh position={[4, 2, 0]} scale={[2.6, 3.2, 2.6]}>
        <BoxGeometry />
        <MeshBasicMaterial color={muted} wireframe />
      </Mesh>
      <Center>
        <SolidBlock position={[4, 2, 0]} rotation={TILT} />
      </Center>
    </>
  );
}

/** A mirror sphere and a block that reflect a sky loaded from a `.hdr` file. */
export function EnvironmentScene(): JSX.Element {
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={[0, 0, 13]} />
      <Loading fallback={null}>
        <Environment files={sky} background intensity={1} />
      </Loading>
      <SolidBlock position={[-1.8, 0, 0]} scale={0.7} rotation={TILT} />
      <Mesh position={[1.9, 0, 0]}>
        <SphereGeometry args={[1.5, 48, 24]} />
        <MeshStandardMaterial metalness={1} roughness={0.06} />
      </Mesh>
    </>
  );
}

function GltfBlock(): JSX.Element {
  const gltf = useGLTF(block);
  return <Primitive object={gltf().scene} rotation={TILT} />;
}

/** The `.glb` of the assets visual, read with `useGLTF` instead of `useLoader`. */
export function GltfScene(): JSX.Element {
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={[0, 0, 13]} />
      <Loading fallback={null}>
        <GltfBlock />
      </Loading>
    </>
  );
}

/** A label that follows its block while the block turns. The overlay is plain HTML. */
export function HtmlScene(): JSX.Element {
  const time = useTime();
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={[0, 0, 13]} />
      <Group rotation={[0, time() * 0.8, 0]}>
        <SolidBlock rotation={[0.35, 0, 0]} />
        <Group position={[0, 2.4, 0]}>
          <Html center>
            <span class="extras-label">Solid</span>
          </Html>
        </Group>
      </Group>
    </>
  );
}

/** Drag to orbit the block. Damping keeps it turning for a moment after the drag. */
export function OrbitScene(): JSX.Element {
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={[6, 3.5, 14]} />
      <SolidBlock />
      <OrbitControls
        enableDamping
        enablePan={false}
        enableZoom={false}
        ref={(controls) => {
          // The page still scrolls when a finger drags vertically across the canvas.
          if (controls.domElement) {
            controls.domElement.style.touchAction = 'pan-y';
          }
        }}
      />
    </>
  );
}

const RING_COUNT = 10;
const RING_RADIUS = 6;

function createRing(): Position[] {
  const positions: Position[] = [];
  for (let index = 0; index < RING_COUNT; index += 1) {
    const angle = (index / RING_COUNT) * Math.PI * 2;
    positions.push([Math.sin(angle) * RING_RADIUS, 0, -Math.cos(angle) * RING_RADIUS]);
  }
  return positions;
}

/** A ring of blocks around the camera. A click locks the pointer, and moving it turns the camera. */
export function PointerLockScene(props: { onLockChange: (locked: boolean) => void }): JSX.Element {
  const [ring] = createSignal(createRing());
  return (
    <>
      <PerspectiveCamera makeDefault fov={60} position={[0, 0, 0]} />
      <For each={ring()}>
        {(position) => <SolidBlock position={position} scale={0.5} rotation={TILT} />}
      </For>
      <PointerLockControls
        onLock={() => {
          props.onLockChange(true);
        }}
        onUnlock={() => {
          props.onLockChange(false);
        }}
      />
    </>
  );
}

function TexturedBox(): JSX.Element {
  const map = useTexture(grid);
  return (
    <Mesh rotation={[0.5, 0.7, 0]}>
      <BoxGeometry args={[2.6, 2.6, 2.6]} />
      <MeshStandardMaterial map={map()} />
    </Mesh>
  );
}

/** A box textured from a `.png` with `useTexture`. */
export function TextureScene(): JSX.Element {
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={[0, 0, 13]} />
      <Loading fallback={null}>
        <TexturedBox />
      </Loading>
    </>
  );
}
