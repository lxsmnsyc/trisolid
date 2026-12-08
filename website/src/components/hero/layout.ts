/** The pit's inner size in world units. The floor sits at y = 0 and the pit is centered on x = 0 and z = 0. */
export interface PitSize {
  /** Between the side walls. */
  width: number;
  /** Between the front and back walls. */
  depth: number;
  /** The top of the canvas, where the lid sits. */
  ceiling: number;
}

export interface HeroView {
  size: PitSize;
  /** Camera distance from its target. */
  distance: number;
  /** The height of the point the camera looks at. */
  targetY: number;
}

export const FOV = 32;
export const ELEVATION = (36 * Math.PI) / 180;
/** A block is never closer than this to a wall, so it stays fully in view. */
const BLOCK_HALF = 0.5;
const PIT_DEPTH = 3;
const BASE_DISTANCE = 11;
/** The narrowest pit, in world units, so a phone still has room for a few blocks. */
const MIN_WIDTH = 7;

/**
 * Frames the pit in the canvas. The side walls sit at the canvas edges, the floor's
 * front edge at the bottom edge and the lid at the top edge, for any canvas shape.
 */
export function getView(aspect: number): HeroView {
  const half = Math.tan((FOV * Math.PI) / 360);
  const sin = Math.sin(ELEVATION);
  const cos = Math.cos(ELEVATION);
  const distance = Math.max(BASE_DISTANCE, MIN_WIDTH / (2 * half * aspect));
  const front = PIT_DEPTH / 2;

  // The camera looks at a point on the y axis, chosen so that the floor's front edge
  // lands on the bottom edge of the canvas.
  const targetY = (half * distance - front * (sin + half * cos)) / (cos - half * sin);

  // The view depth of the front edge sets how wide the canvas is there.
  const frontDepth = distance + sin * targetY - cos * front;
  const width = 2 * (frontDepth * half * aspect - BLOCK_HALF);

  // The top edge of the canvas, where it crosses the plane z = 0.
  const cameraY = targetY + sin * distance;
  const t = (cos * distance) / (cos + half * sin);
  const ceiling = cameraY + t * (half * cos - sin);

  return { size: { width, depth: PIT_DEPTH, ceiling }, distance, targetY };
}
