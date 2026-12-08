import { Box3, type BufferGeometry, Euler, ExtrudeGeometry, Matrix4, Vector3 } from 'three';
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

/**
 * How the block stands on its own: turned on x so it rests on the outer corner
 * edge of the darker piece. The hero pit ignores this, since its blocks tumble.
 */
export const STANCE: BlockVector = [(130 * Math.PI) / 180, 0, 0];

/**
 * Where to put the standing block so that its middle is at the origin. Apply
 * `STANCE` as the rotation and this as the position of the same group.
 */
export function getStanceOffset(): BlockVector {
  // Bound both pieces after the stance rotation, then move the middle to the origin.
  const rotation = new Euler(...STANCE);
  const positions = getPiecePositions();
  const bounds = new Box3();
  for (const [flip, position] of [
    [false, positions.lower],
    [true, positions.upper],
  ] as const) {
    const geometry = createDropGeometry(flip, false);
    geometry.translate(...position);
    geometry.applyMatrix4(new Matrix4().makeRotationFromEuler(rotation));
    geometry.computeBoundingBox();
    bounds.union(geometry.boundingBox!);
    geometry.dispose();
  }
  const center = bounds.getCenter(new Vector3());
  return [-center.x, -center.y, -center.z];
}
