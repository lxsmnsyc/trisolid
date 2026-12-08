import type { JSX } from '@solidjs/web';
import type { ComponentProps } from 'solid-js';
import type { BufferGeometry } from 'three';
import { Group, Mesh, MeshPhysicalMaterial } from 'trisolid';
import { DEFAULT_LOOK } from '../hero/look';
import {
  STANCE,
  createDropGeometry,
  getPiecePositions,
  getStanceOffset,
} from '../hero/solid-block';

interface BlockGeometries {
  lower: BufferGeometry;
  upper: BufferGeometry;
}

let geometries: BlockGeometries | undefined;
let stanceOffset: [number, number, number] | undefined;

/** One pair of geometries for every block on the page. trisolid does not dispose them. */
function getGeometries(): BlockGeometries {
  geometries ??= { lower: createDropGeometry(false), upper: createDropGeometry(true) };
  return geometries;
}

/**
 * The Solid logo block of the hero, standing on the outer corner edge of the
 * darker piece, centered on its origin, in the hero's colors and clearcoat.
 */
export default function SolidBlock(props: ComponentProps<typeof Group>): JSX.Element {
  const { lower, upper } = getGeometries();
  const positions = getPiecePositions();
  stanceOffset ??= getStanceOffset();
  return (
    <Group {...props}>
      <Group rotation={STANCE} position={stanceOffset}>
        <Mesh geometry={lower} position={positions.lower}>
          <MeshPhysicalMaterial
            color={DEFAULT_LOOK.lowerColor}
            roughness={DEFAULT_LOOK.roughness}
            clearcoat={DEFAULT_LOOK.clearcoat}
            clearcoatRoughness={DEFAULT_LOOK.clearcoatRoughness}
          />
        </Mesh>
        <Mesh geometry={upper} position={positions.upper}>
          <MeshPhysicalMaterial
            color={DEFAULT_LOOK.upperColor}
            roughness={DEFAULT_LOOK.roughness}
            clearcoat={DEFAULT_LOOK.clearcoat}
            clearcoatRoughness={DEFAULT_LOOK.clearcoatRoughness}
          />
        </Mesh>
      </Group>
    </Group>
  );
}
