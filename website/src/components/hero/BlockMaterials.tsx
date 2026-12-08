import type { JSX } from '@solidjs/web';
import type { Material, Mesh } from 'three';
import { MeshPhysicalMaterial } from 'trisolid';
import { look } from './look';

/**
 * Attaches a material to one slot of the mesh's material list. ExtrudeGeometry
 * puts the caps in group 0 and the walls in group 1, so slot 0 colors the caps
 * and slot 1 the walls.
 */
function attachSlot(slot: 0 | 1): (mesh: Mesh, material: Material) => () => void {
  return (mesh, material) => {
    const list = Array.isArray(mesh.material) ? mesh.material : [];
    list[slot] = material;
    mesh.material = list;
    return () => {
      if (list[slot] === material) {
        list.splice(slot, 1);
      }
    };
  };
}

/**
 * The two materials of a logo piece, bound to the live look, as children of
 * its `Mesh`: face-colored caps and side-colored walls, like the logo.
 */
export default function BlockMaterials(): JSX.Element {
  return (
    <>
      <MeshPhysicalMaterial
        attach={attachSlot(0)}
        color={look.faceColor}
        roughness={look.faceRoughness}
        metalness={0}
        clearcoat={look.clearcoat}
        clearcoatRoughness={look.clearcoatRoughness}
      />
      <MeshPhysicalMaterial
        attach={attachSlot(1)}
        color={look.sideColor}
        roughness={look.roughness}
        metalness={0}
        clearcoat={look.clearcoat}
        clearcoatRoughness={look.clearcoatRoughness}
      />
    </>
  );
}
