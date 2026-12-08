/**
 * Copies of the code samples in `packages/trisolid/README.md`. Most sit in a function that is
 * never called, so `tsc --noEmit` only type-checks them. The "Testing" sample runs. The README imports from `trisolid` and `trisolid/testing`, and this file imports the
 * same names from `src`.
 */
// The samples are written for users, so they skip the return types and the void-return style
// the repo's own code follows.
/* oxlint-disable typescript/explicit-function-return-type, typescript/strict-void-return, typescript/no-confusing-void-expression, no-console */
import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import type { ComponentProps } from 'solid-js';
import { For, Loading, createEffect, createSignal } from 'solid-js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, expectTypeOf, it } from 'vitest';
import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Canvas,
  DirectionalLight,
  Group,
  Instance,
  Instances,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Primitive,
  SphereGeometry,
  asset,
  createComponent,
  invalidate,
  useEvents,
  useFrame,
  useLoader,
  useThree,
  useTime,
} from '../../src/index';
import type { Vector3Tuple } from '../../src/index';
import { cleanup, click, renderCanvas } from '../../src/testing/index';

// Sample: "Coming from React Three Fiber". Also used by the testing sample.
function Box(props: ComponentProps<typeof Mesh>) {
  const time = useTime();
  const [hovered, setHovered] = createSignal(false);
  const [active, setActive] = createSignal(false);
  return (
    <Mesh
      {...props}
      rotation={[time(), 0, 0]}
      scale={active() ? 1.5 : 1}
      onClick={() => setActive((value) => !value)}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <BoxGeometry args={[1, 1, 1]} />
      <MeshStandardMaterial color={hovered() ? 'hotpink' : 'orange'} />
    </Mesh>
  );
}

it('lead', () => {
  function sample() {
    function SpinningBox() {
      const time = useTime();
      return (
        <Mesh rotation={[0, time(), 0]}>
          <BoxGeometry args={[1, 1, 1]} />
          <MeshStandardMaterial color="orange" />
        </Mesh>
      );
    }
    return SpinningBox;
  }
  expectTypeOf(sample).toBeFunction();
});

it('first scene', () => {
  function sample() {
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

    render(
      () => (
        <Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
          <AmbientLight intensity={0.3} />
          <DirectionalLight position={[5, 5, 5]} />
          <SpinningBox />
        </Canvas>
      ),
      document.getElementById('app')!,
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('composing components', () => {
  function sample() {
    function Spinner(props: { speed: number; children?: JSX.Element }) {
      const time = useTime();
      return <Group rotation={[0, time() * props.speed, 0]}>{props.children}</Group>;
    }

    return (
      <Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
        <Spinner speed={1}>
          <Mesh position={[0, 1, 0]}>
            <BoxGeometry args={[1, 1, 1]} />
            <MeshStandardMaterial color="orange" />
          </Mesh>
        </Spinner>
      </Canvas>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('time from mount', () => {
  function sample() {
    function PopIn(props: { children?: JSX.Element }) {
      const time = useTime({ from: 'mount' });
      return <Group scale={Math.min(time() * 2, 1)}>{props.children}</Group>;
    }
    return PopIn;
  }
  expectTypeOf(sample).toBeFunction();
});

it('useFrame', () => {
  function sample() {
    function Rain(props: { geometry: THREE.BufferGeometry }) {
      useFrame((_state, delta) => {
        const position = props.geometry.getAttribute('position');
        for (let index = 0; index < position.count; index++) {
          position.setY(index, position.getY(index) - delta);
        }
        position.needsUpdate = true;
      });
      return <Points geometry={props.geometry} />;
    }
    return Rain;
  }
  expectTypeOf(sample).toBeFunction();
});

it('useThree', () => {
  function sample() {
    function CanvasWidth() {
      const three = useThree();
      createEffect(
        () => three.size.width,
        (width) => console.log('canvas width', width),
      );
      return null;
    }
    return CanvasWidth;
  }
  expectTypeOf(sample).toBeFunction();
});

it('props', () => {
  function sample() {
    const sharedBox = new THREE.BoxGeometry(1, 1, 1);
    const sharedMaterial = new THREE.MeshStandardMaterial({ color: 'orange' });
    const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);

    return (
      <>
        <PerspectiveCamera makeDefault position={[0, 2, 6]} fov={45} />
        <DirectionalLight castShadow position={[5, 5, 5]} />
        <Mesh castShadow scale={2}>
          <SphereGeometry args={[1, 32, 32]} />
          <MeshStandardMaterial color="orange" roughness={0.4} />
        </Mesh>
        <Mesh geometry={sharedBox} material={sharedMaterial} position={[2, 0, 0]} />
        <Points>
          <BufferGeometry>
            <BufferAttribute attach="attributes.position" args={[positions, 3]} />
          </BufferGeometry>
          <PointsMaterial size={0.05} />
        </Points>
      </>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('nested object props', () => {
  function sample() {
    return (
      <DirectionalLight
        castShadow
        position={[5, 5, 5]}
        shadow={{ mapSize: [2048, 2048], bias: -0.001 }}
      />
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('demand frameloop with useTime', () => {
  function sample() {
    function SpinningBox() {
      const time = useTime();
      return (
        <Mesh rotation={[0, time(), 0]}>
          <BoxGeometry args={[1, 1, 1]} />
          <MeshStandardMaterial color="orange" />
        </Mesh>
      );
    }

    return (
      <Canvas frameloop="demand">
        <SpinningBox />
        <Mesh position={[2, 0, 0]}>
          <BoxGeometry />
          <MeshStandardMaterial color="hotpink" />
        </Mesh>
      </Canvas>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('Primitive with own fields and typed ref', () => {
  function sample() {
    const spot = new THREE.SpotLight('white', 2);
    return (
      <Primitive
        object={spot}
        angle={0.3}
        penumbra={0.5}
        intensity={2}
        ref={(light) => {
          expectTypeOf(light).toEqualTypeOf<THREE.SpotLight>();
          console.log(light.angle);
        }}
      />
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('createComponent', () => {
  function sample() {
    const AxesHelper = createComponent(THREE.AxesHelper);
    const Fog = createComponent(THREE.Fog);

    return (
      <>
        <AxesHelper args={[2]} position={[0, 0.01, 0]} />
        <Fog attach="fog" args={['white', 5, 20]} />
      </>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('Primitive', () => {
  function sample() {
    const helper = new THREE.GridHelper(10, 10);
    return (
      <Primitive object={helper} position={[0, -1, 0]}>
        <Mesh>
          <BoxGeometry />
          <MeshStandardMaterial color="orange" />
        </Mesh>
      </Primitive>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('events', () => {
  function sample() {
    function Selectable(props: { onSelect: () => void }) {
      return (
        <Mesh
          onClick={(event) => {
            event.stopPropagation();
            props.onSelect();
          }}
        >
          <BoxGeometry />
          <MeshStandardMaterial color="orange" />
        </Mesh>
      );
    }

    function Scene() {
      const [selected, setSelected] = createSignal(false);
      return (
        <Canvas onPointerMissed={() => setSelected(false)}>
          <Selectable onSelect={() => setSelected(true)} />
          <AmbientLight intensity={selected() ? 1 : 0.3} />
        </Canvas>
      );
    }
    return Scene;
  }
  expectTypeOf(sample).toBeFunction();
});

it('useEvents', () => {
  function sample() {
    function Marker() {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial());
      useEvents(mesh, { onClick: (event) => console.log('hit at', event.point) });
      return <Primitive object={mesh} />;
    }
    return Marker;
  }
  expectTypeOf(sample).toBeFunction();
});

it('loading', () => {
  function sample() {
    function Model(props: { url: string }) {
      const gltf = useLoader(GLTFLoader, () => props.url);
      return <Primitive object={gltf().scene} />;
    }

    return (
      <Canvas>
        <Loading
          fallback={
            <Mesh>
              <BoxGeometry />
              <MeshBasicMaterial wireframe />
            </Mesh>
          }
        >
          <Model url="/robot.glb" />
        </Loading>
      </Canvas>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('loading lists and preload', () => {
  function sample() {
    function Textured() {
      const textures = useLoader(THREE.TextureLoader, ['/albedo.png', '/normal.png']);
      return (
        <Mesh>
          <BoxGeometry />
          <MeshStandardMaterial map={textures()[0]} normalMap={textures()[1]} />
        </Mesh>
      );
    }

    useLoader.preload(GLTFLoader, '/robot.glb');
    return Textured;
  }
  expectTypeOf(sample).toBeFunction();
});

it('asset handles', () => {
  function sample() {
    const robot = asset(GLTFLoader, '/robot.glb');

    function Robot() {
      const gltf = useLoader(robot);
      return <Primitive object={gltf().scene} />;
    }

    useLoader.preload(robot);
    return Robot;
  }
  expectTypeOf(sample).toBeFunction();
});

it('instancing', () => {
  function sample() {
    const [items] = createSignal<{ position: Vector3Tuple; color: string }[]>([
      { position: [0, 0, 0], color: 'orange' },
      { position: [2, 0, 0], color: 'hotpink' },
    ]);

    return (
      <Instances limit={1000}>
        <BoxGeometry />
        <MeshStandardMaterial />
        <For each={items()}>
          {(item) => <Instance position={item.position} color={item.color} />}
        </For>
      </Instances>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

// Sample: "Testing". It runs here as written.
describe('testing', () => {
  afterEach(cleanup);

  it('spins and grows on click', () => {
    const view = renderCanvas(() => <Box name="box" />, {
      camera: { position: [0, 0, 5] },
    });

    view.advance(60, 1 / 60); // 60 frames of 1/60 s
    const box = view.scene.getObjectByName('box')!;
    expect(box.rotation.x).toBeCloseTo(1);

    click(view, [0, 0, 0]); // pointer at the world origin
    expect(box.scale.x).toBe(1.5);
  });

  it('checks demand scheduling with framePending', () => {
    const view = renderCanvas(() => <Mesh />, { frameloop: 'demand' });
    view.advance(); // draws the first frame
    expect(view.framePending()).toBe(false);

    invalidate();
    expect(view.framePending()).toBe(true);
  });
});
