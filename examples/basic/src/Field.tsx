import type { JSX } from '@solidjs/web';
import { For, Show } from 'solid-js';
import type { Vector3Tuple } from 'trisolid';
import { BoxGeometry, Instance, Instances, MeshStandardMaterial, useTime } from 'trisolid';

const size = 8;

interface Cell {
  x: number;
  z: number;
  color: string;
}

function makeCells(): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      cells.push({
        x: (column - size / 2) * 0.5,
        z: (row - size / 2) * 0.5,
        color: `hsl(${(row * size + column) * 5}, 70%, 55%)`,
      });
    }
  }
  return cells;
}

const cells = makeCells();

function Wave(props: { cell: Cell }): JSX.Element {
  const time = useTime();
  const position = (): Vector3Tuple => [
    props.cell.x,
    Math.sin(time() * 2 + props.cell.x + props.cell.z) * 0.2,
    props.cell.z,
  ];
  return <Instance position={position()} color={props.cell.color} />;
}

/** A grid of boxes drawn as one `InstancedMesh`. Each box rides a wave while `animate` is on. */
export function Field(props: { animate?: boolean }): JSX.Element {
  return (
    <Instances limit={size * size} position={[0, -3, -2]}>
      <BoxGeometry args={[0.4, 0.4, 0.4]} />
      <MeshStandardMaterial />
      <For each={cells}>
        {(cell) => (
          <Show
            when={props.animate}
            fallback={<Instance position={[cell.x, 0, cell.z]} color={cell.color} />}
          >
            <Wave cell={cell} />
          </Show>
        )}
      </For>
    </Instances>
  );
}
