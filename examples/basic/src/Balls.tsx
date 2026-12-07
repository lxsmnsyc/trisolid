import type { JSX } from '@solidjs/web';
import { For, createSignal } from 'solid-js';
import type { Vector3Tuple } from 'trisolid';
import { Mesh, MeshStandardMaterial, SphereGeometry } from 'trisolid';

interface Ball {
  position: Vector3Tuple;
  color: string;
}

const colors = ['tomato', 'gold', 'seagreen', 'royalblue'];

function makeBalls(): Ball[] {
  const balls: Ball[] = [];
  for (const [index, color] of colors.entries()) {
    balls.push({ position: [index * 1.2 - 1.8, -1.5, 0], color });
  }
  return balls;
}

/** A row of balls from a `For` list. A click removes a ball. */
export function Balls(): JSX.Element {
  const [balls, setBalls] = createSignal(makeBalls());

  function removeBall(ball: Ball): void {
    setBalls((list) => {
      const rest: Ball[] = [];
      for (const entry of list) {
        if (entry !== ball) {
          rest.push(entry);
        }
      }
      return rest;
    });
  }

  return (
    <For each={balls()}>
      {(ball) => (
        <Mesh
          name="ball"
          position={ball.position}
          onClick={() => {
            removeBall(ball);
          }}
        >
          <SphereGeometry args={[0.4, 32, 16]} />
          <MeshStandardMaterial color={ball.color} roughness={0.4} />
        </Mesh>
      )}
    </For>
  );
}
