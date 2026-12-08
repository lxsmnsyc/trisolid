import type { Vector2 } from 'three';
import { Shape } from 'three';

/**
 * The numbers of the piece outline. `length` and `width` scale the extruded
 * outline on x and y.
 */
export const SHAPE = {
  radius: 0.67,
  length: 1.5,
  width: 1.5,
};

const EPSILON = 1e-6;

/** Rebuilds a shape from its sampled points, without repeated points. */
function dropRepeats(shape: Shape, segments: number): Shape {
  const points: Vector2[] = [];
  for (const point of shape.extractPoints(segments).shape) {
    const last = points.at(-1);
    if (!last || last.distanceTo(point) > EPSILON) {
      points.push(point);
    }
  }
  if (points.length > 1 && points[0].distanceTo(points.at(-1)!) <= EPSILON) {
    points.pop();
  }
  return new Shape(points);
}

/**
 * The 2D outline of one piece: a quarter circle of radius 2r with a half
 * circle of radius r on one straight edge. Nothing else depends on how this
 * is built. `segments` sets how finely the arcs are sampled.
 */
export function createBlockShape(segments = 48): Shape {
  const r = SHAPE.radius;
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.lineTo(2 * r, 0);
  shape.absarc(0, 0, 2 * r, 0, Math.PI / 2, false);
  shape.absarc(0, r, r, Math.PI / 2, Math.PI * 1.5, false);
  // The doubled point where the arcs meet would make the bevel cut a notch.
  return dropRepeats(shape, segments);
}
