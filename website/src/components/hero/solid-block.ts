import { type BufferGeometry, ExtrudeGeometry } from 'three';
import { SHAPE, createBlockShape } from './block-shape.ts';

/** The block layout numbers. The outline numbers are in `block-shape.ts`. */
export const BLOCK = {
  thickness: 1.46,
  offsetX: 0.2,
  offsetZ: 0.8,
  gap: 0.06,
};

/**
 * One piece, extruded, centered and laid flat. `detail` false builds a coarse
 * piece without the bevel, which is enough for a collision hull. `segments` sets
 * how finely the arcs of the detailed piece are sampled.
 */
export function createDropGeometry(flip: boolean, detail = true, segments = 48): BufferGeometry {
  const geometry = new ExtrudeGeometry(createBlockShape(detail ? segments : 10), {
    depth: BLOCK.thickness,
    bevelEnabled: detail,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 1,
  });
  geometry.scale(SHAPE.length, SHAPE.width, 1);
  geometry.center();
  geometry.rotateX(-Math.PI / 2);
  if (flip) {
    geometry.rotateY(Math.PI);
  }
  return geometry;
}

export type BlockVector = [x: number, y: number, z: number];

/**
 * Where each piece sits in the block. The block is centered on its own origin
 * so that it spins around its middle. The upper piece rests on the lower one.
 */
export function getPiecePositions(): { lower: BlockVector; upper: BlockVector } {
  const half = (BLOCK.thickness + BLOCK.gap) / 2;
  return {
    lower: [BLOCK.offsetX, -half, -BLOCK.offsetZ],
    upper: [-BLOCK.offsetX, half, BLOCK.offsetZ],
  };
}
