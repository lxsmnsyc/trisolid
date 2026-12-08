import type { JSX } from '@solidjs/web';
import {
  For,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
} from 'solid-js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  type BufferGeometry,
  NeutralToneMapping,
  PMREMGenerator,
  Plane,
  Raycaster,
  type DirectionalLight as ThreeDirectionalLight,
  type Group as ThreeGroup,
  Vector2,
  Vector3,
} from 'three';
import {
  Canvas,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  ShadowMaterial,
  type ThreeEvent,
  type ThreeState,
  useFrame,
  useThree,
} from 'trisolid';
import { ELEVATION, FOV, getView } from './layout';
import { look } from './look';
import type { PitSize } from './layout';
import { BLOCK_SCALE, type Pit } from './physics';
import { createDropGeometry, getPiecePositions } from './solid-block';

const READOUT_EVERY = 10;

/** How many times a component body has run. A Solid component runs once. */
let componentRuns = 0;

function Block(props: {
  index: number;
  pit: Pit;
  lower: BufferGeometry;
  upper: BufferGeometry;
  onReady: (index: number, group: ThreeGroup) => void;
  onGrab: (index: number, event: ThreeEvent<PointerEvent>) => void;
  onHover: (hovered: boolean) => void;
}): JSX.Element {
  componentRuns += 1;
  const positions = getPiecePositions();
  const scale = BLOCK_SCALE;
  return (
    <Group
      ref={(group) => {
        props.onReady(props.index, group);
      }}
      onPointerDown={(event) => {
        props.onGrab(props.index, event);
      }}
      onPointerEnter={() => {
        props.onHover(true);
      }}
      onPointerLeave={() => {
        props.onHover(false);
      }}
    >
      <Mesh
        geometry={props.lower}
        position={[
          positions.lower[0] * scale,
          positions.lower[1] * scale,
          positions.lower[2] * scale,
        ]}
        scale={scale}
        castShadow
        receiveShadow
      >
        <MeshPhysicalMaterial
          color={look.lowerColor}
          roughness={look.roughness}
          metalness={0}
          clearcoat={look.clearcoat}
          clearcoatRoughness={look.clearcoatRoughness}
        />
      </Mesh>
      <Mesh
        geometry={props.upper}
        position={[
          positions.upper[0] * scale,
          positions.upper[1] * scale,
          positions.upper[2] * scale,
        ]}
        scale={scale}
        castShadow
        receiveShadow
      >
        <MeshPhysicalMaterial
          color={look.upperColor}
          roughness={look.roughness}
          metalness={0}
          clearcoat={look.clearcoat}
          clearcoatRoughness={look.clearcoatRoughness}
        />
      </Mesh>
    </Group>
  );
}

function getCursor(holding: boolean, hovered: boolean): string {
  if (holding) {
    return 'grabbing';
  }
  return hovered ? 'grab' : '';
}

/** The pit, its blocks and the pointer handling. Reads the canvas, so it lives inside `Canvas`. */
function Pile(props: { pit: Pit; readout?: HTMLElement }): JSX.Element {
  componentRuns += 1;
  // The pit and readout are fixed for the life of the scene.
  const pit = untrack(() => props.pit);
  const readout = untrack(() => props.readout);
  const three = useThree();

  // One geometry per piece, shared by every block.
  const lower = createMemo(() => createDropGeometry(false));
  const upper = createMemo(() => createDropGeometry(true));
  const indices: number[] = [];
  for (let index = 0; index < pit.bodies.length; index += 1) {
    indices.push(index);
  }
  const groups: ThreeGroup[] = [];

  // The camera frames the pit so its walls sit at the canvas edges, on any canvas shape.
  const view = createMemo(() =>
    getView(three.size.height > 0 ? three.size.width / three.size.height : 2),
  );
  const camera = createMemo(() => {
    const { distance, targetY } = view();
    return {
      position: [0, targetY + Math.sin(ELEVATION) * distance, Math.cos(ELEVATION) * distance] as [
        number,
        number,
        number,
      ],
      rotation: [-ELEVATION, 0, 0] as [number, number, number],
    };
  });

  // The walls follow the canvas when it is resized.
  createEffect(
    () => view().size,
    (size) => {
      pit.resize(size);
      three.invalidate(2);
    },
  );

  // Cursor state: a block under the pointer shows a grab hand.
  const [hovered, setHovered] = createSignal(0);
  const [holding, setHolding] = createSignal(false);
  createEffect(
    () => getCursor(holding(), hovered() > 0),
    (cursor) => {
      three.canvas.style.cursor = cursor;
    },
  );

  // Drag state lives outside the reactive graph: it changes with every pointer event.
  const plane = new Plane();
  const raycaster = new Raycaster();
  const hit = new Vector3();
  const direction = new Vector3();
  const pointer = new Vector2();
  const offset = new Vector3();
  let pointerId = -1;

  function writeTransform(index: number): void {
    const body = pit.bodies[index];
    const group = groups[index];
    const position = body.translation();
    const rotation = body.rotation();
    group.position.set(position.x, position.y, position.z);
    group.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  }

  function registerGroup(index: number, group: ThreeGroup): void {
    groups[index] = group;
    writeTransform(index);
  }

  function startGrab(index: number, event: ThreeEvent<PointerEvent>): void {
    event.stopPropagation();
    if (pointerId !== -1) {
      return;
    }

    // The block is pulled on a plane that faces the camera, through the point that was hit.
    const body = pit.bodies[index];
    const position = body.translation();
    three.camera.getWorldDirection(direction);
    plane.setFromNormalAndCoplanarPoint(direction, event.point);
    offset.set(position.x - event.point.x, position.y - event.point.y, position.z - event.point.z);
    pointerId = event.nativeEvent.pointerId;
    three.canvas.setPointerCapture(pointerId);
    pit.grab(index, [position.x, position.y, position.z]);
    setHolding(true);
    three.invalidate();
  }

  function moveGrab(event: PointerEvent): void {
    if (event.pointerId !== pointerId) {
      return;
    }
    const rect = three.canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, three.camera);
    if (!raycaster.ray.intersectPlane(plane, hit)) {
      return;
    }

    // The target stays inside the pit, so a drag cannot push a block through a wall.
    const { size } = pit;
    const x = Math.max(-size.width / 2, Math.min(size.width / 2, hit.x + offset.x));
    const y = Math.max(0.4, Math.min(size.ceiling - 0.4, hit.y + offset.y));
    const z = Math.max(-size.depth / 2 + 0.4, Math.min(size.depth / 2 - 0.4, hit.z + offset.z));
    pit.moveTarget([x, y, z], event.timeStamp);
    three.invalidate();
  }

  function endGrab(event: PointerEvent): void {
    if (event.pointerId !== pointerId) {
      return;
    }
    three.canvas.releasePointerCapture(pointerId);
    pointerId = -1;
    pit.release();
    setHolding(false);
    three.invalidate();
  }

  // Touch scrolls the page unless the finger lands on a block.
  function guardTouch(event: TouchEvent): void {
    const touch = event.touches.item(0);
    if (!touch) {
      return;
    }
    const rect = three.canvas.getBoundingClientRect();
    pointer.set(
      ((touch.clientX - rect.left) / rect.width) * 2 - 1,
      -((touch.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, three.camera);
    if (raycaster.intersectObjects(groups, true).length > 0) {
      event.preventDefault();
    }
  }

  let baseline = componentRuns;
  onSettled(() => {
    const { canvas } = three;
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointermove', moveGrab);
    canvas.addEventListener('pointerup', endGrab);
    canvas.addEventListener('pointercancel', endGrab);
    canvas.addEventListener('touchstart', guardTouch, { passive: false });
    // The baseline for the readout: bodies that run from now on are re-renders.
    baseline = componentRuns;
    return () => {
      canvas.removeEventListener('pointermove', moveGrab);
      canvas.removeEventListener('pointerup', endGrab);
      canvas.removeEventListener('pointercancel', endGrab);
      canvas.removeEventListener('touchstart', guardTouch);
    };
  });

  // The shadow box hugs the pit, so the 1024 map keeps its detail.
  let shadowLight: ThreeDirectionalLight | undefined;
  createEffect(
    () => view().size,
    (size) => {
      if (shadowLight) {
        fitShadow(shadowLight, size);
        three.invalidate(2);
      }
    },
  );

  // Exposure is a renderer setting, so it has no prop.
  createEffect(
    () => look.exposure,
    (exposure) => {
      three.renderer.toneMappingExposure = exposure;
      three.invalidate(2);
    },
  );

  // A paused loop that resumes needs a frame to start from.
  createEffect(
    () => three.frameloop,
    (mode) => {
      if (mode === 'demand') {
        three.invalidate(2);
      }
    },
  );

  // The physics runs here and writes to the objects, so no component re-renders.
  let frames = 0;
  useFrame((state, delta) => {
    pit.advance(delta);
    for (let index = 0; index < groups.length; index += 1) {
      writeTransform(index);
    }
    frames += 1;
    const active = pit.isActive();
    if (active) {
      state.invalidate();
    }
    if (readout && (!active || frames % READOUT_EVERY === 0)) {
      const rerenders = componentRuns - baseline;
      readout.textContent = `${rerenders} component re-renders in ${frames.toLocaleString('en-US')} frames`;
    }
  });

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={FOV}
        position={camera().position}
        rotation={camera().rotation}
      />
      <RoomLight />
      <HemisphereLight args={['#ffffff', '#8899aa', 0.12]} />
      <DirectionalLight
        color="#ffffff"
        intensity={look.keyIntensity}
        position={[
          Math.sin((look.keyAngle * Math.PI) / 180) * 8,
          10,
          Math.cos((look.keyAngle * Math.PI) / 180) * 8,
        ]}
        castShadow
        ref={(light) => {
          shadowLight = light;
        }}
      />
      <Mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <PlaneGeometry args={[60, 30]} />
        <ShadowMaterial opacity={look.shadowOpacity} />
      </Mesh>
      <For each={indices}>
        {(index) => (
          <Block
            index={index}
            pit={pit}
            lower={lower()}
            upper={upper()}
            onReady={registerGroup}
            onGrab={startGrab}
            onHover={(isHovered) => {
              setHovered((count) => count + (isHovered ? 1 : -1));
            }}
          />
        )}
      </For>
    </>
  );
}

/** Sizes the light's shadow box to the pit. */
function fitShadow(light: ThreeDirectionalLight, size: PitSize): void {
  const box = light.shadow.camera;
  const reach = size.width / 2 + 2;
  box.left = -reach;
  box.right = reach;
  box.top = size.depth / 2 + 6;
  box.bottom = -(size.depth / 2 + 6);
  box.near = 1;
  box.far = 40;
  box.updateProjectionMatrix();
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.radius = 1.5;
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.02;
}

/**
 * A softly lit room as the reflection source, built with three's `RoomEnvironment`.
 * It needs no download. The extras `Environment` loads files only, so this sets
 * `scene.environment` itself.
 */
function RoomLight(): JSX.Element {
  const three = useThree();
  const generator = new PMREMGenerator(three.renderer);
  const target = generator.fromScene(new RoomEnvironment(), 0.04);
  generator.dispose();
  three.scene.environment = target.texture;
  onCleanup(() => {
    three.scene.environment = null;
    target.dispose();
  });
  createEffect(
    () => look.envIntensity,
    (intensity) => {
      three.scene.environmentIntensity = intensity;
      three.invalidate(2);
    },
  );
  return null;
}

/** Neutral tone mapping keeps the colors saturated. Output stays sRGB. */
function configureRenderer(state: ThreeState): void {
  state.renderer.toneMapping = NeutralToneMapping;
}

/**
 * The hero scene: a pit of Solid blocks that can be grabbed and thrown. The
 * caller loads the physics first, so the canvas never shows an empty pit.
 */
export default function HeroScene(props: {
  pit: Pit;
  /** False pauses the frame loop, for when the hero is off screen. */
  active: boolean;
  readout?: HTMLElement;
}): JSX.Element {
  return (
    <Canvas
      frameloop={props.active ? 'demand' : 'never'}
      shadows
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
      camera={{ position: [0, 5, 10], fov: FOV }}
      onCreated={configureRenderer}
    >
      <Pile pit={props.pit} readout={props.readout} />
    </Canvas>
  );
}
