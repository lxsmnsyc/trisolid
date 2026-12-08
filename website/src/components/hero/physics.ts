import type { Collider, RigidBody, World } from '@dimforge/rapier3d-compat';
import type { PitSize } from './layout';
import { createDropGeometry, getPiecePositions } from './solid-block';

/** World size of one block, as a scale of the block's own units. */
export const BLOCK_SCALE = 0.3;
const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 3;
const SETTLE_STEPS = 420;
const PULL_STIFFNESS = 22;
const MAX_PULL_SPEED = 40;
const MAX_THROW_SPEED = 28;
const THROW_WINDOW_MS = 90;
const WALL_THICKNESS = 2;
/** Distance from the right wall to the pour stream, and how wide the stream is. */
const POUR_INSET = 0.8;
const POUR_SPREAD = 1.2;
/** Height between blocks in the stream, so they arrive one after another. */
const POUR_GAP = 0.9;
/** Leftward speed each block starts with, so the pile spreads from the right. */
const POUR_PUSH_MIN = 1;
const POUR_PUSH_RANGE = 4;

export interface Pit {
  readonly bodies: readonly RigidBody[];
  readonly size: PitSize;
  /** Moves the walls to a new size, as when the canvas is resized. */
  resize(size: PitSize): void;
  /** Advances the simulation by `delta` seconds of real time. */
  advance(delta: number): void;
  /** True while any block still moves, or a block is held. */
  isActive(): boolean;
  /** Holds a block: it is pulled toward the target each step. */
  grab(index: number, target: [number, number, number]): void;
  moveTarget(target: [number, number, number], time: number): void;
  /** Lets go of the held block, and throws it with the target's recent speed. */
  release(): void;
  dispose(): void;
}

interface Sample {
  time: number;
  point: [number, number, number];
}

/** Collects the unique corner points of a geometry, moved and scaled into the block. */
function collectHull(
  positions: ArrayLike<number>,
  offset: [number, number, number],
): Float32Array<ArrayBuffer> {
  const seen = new Set<string>();
  const points: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] * BLOCK_SCALE + offset[0] * BLOCK_SCALE;
    const y = positions[i + 1] * BLOCK_SCALE + offset[1] * BLOCK_SCALE;
    const z = positions[i + 2] * BLOCK_SCALE + offset[2] * BLOCK_SCALE;
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    points.push(x, y, z);
  }
  return new Float32Array(points);
}

/**
 * Builds the pit: a floor, four walls and a lid, with `count` blocks above it.
 * Rapier loads here, so this module stays out of the main bundle. With
 * `settled`, the blocks have already fallen and rest in a pile.
 */
export async function createPit(count: number, settled: boolean, size: PitSize): Promise<Pit> {
  // Load the engine and its WebAssembly on demand.
  const { default: RAPIER } = await import('@dimforge/rapier3d-compat');
  await RAPIER.init();
  const world: World = new RAPIER.World({ x: 0, y: -32, z: 0 });
  world.timestep = STEP;

  // The pit: a floor, four walls and a lid that no block can pass.
  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  let walls: Collider[] = [];
  let lid: Collider | undefined;

  function addSlab(x: number, y: number, z: number, hx: number, hy: number, hz: number): Collider {
    return world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setFriction(0.8)
        .setRestitution(0.2)
        .setTranslation(x, y, z),
      fixed,
    );
  }

  // The floor, the two side walls and the front and back walls. The walls reach far above the canvas.
  function buildWalls(): void {
    for (const wall of walls) {
      world.removeCollider(wall, false);
    }
    const { width, depth } = size;
    const t = WALL_THICKNESS / 2;
    // The walls reach above the whole pour stream, so no block falls outside.
    const reach = size.ceiling + count * POUR_GAP + 10;
    walls = [
      addSlab(0, -t, 0, width / 2 + WALL_THICKNESS, t, depth / 2 + WALL_THICKNESS),
      addSlab(-(width / 2 + t), reach / 2, 0, t, reach / 2, depth / 2 + WALL_THICKNESS),
      addSlab(width / 2 + t, reach / 2, 0, t, reach / 2, depth / 2 + WALL_THICKNESS),
      addSlab(0, reach / 2, -(depth / 2 + t), width / 2 + WALL_THICKNESS, reach / 2, t),
      addSlab(0, reach / 2, depth / 2 + t, width / 2 + WALL_THICKNESS, reach / 2, t),
    ];
    if (lid) {
      world.removeCollider(lid, false);
      lid = undefined;
    }
  }
  buildWalls();

  // One hull per piece, built once from a coarse copy of the piece.
  const positions = getPiecePositions();
  const lowerHull = collectHull(
    createDropGeometry(false, false).getAttribute('position').array,
    positions.lower,
  );
  const upperHull = collectHull(
    createDropGeometry(true, false).getAttribute('position').array,
    positions.upper,
  );

  // Each block is one rigid body with a collider per piece.
  const bodies: RigidBody[] = [];
  for (let i = 0; i < count; i += 1) {
    // Blocks pour in from the right: one stream above the right edge, each a
    // little higher than the last, pushed left so the pile spreads from there.
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(
          size.width / 2 - POUR_INSET - Math.random() * POUR_SPREAD,
          size.ceiling + 0.8 + i * POUR_GAP,
          (Math.random() - 0.5) * (size.depth - 1),
        )
        .setLinvel(-(POUR_PUSH_MIN + Math.random() * POUR_PUSH_RANGE), 0, 0)
        .setRotation(randomQuaternion())
        .setLinearDamping(0.05)
        .setAngularDamping(0.4)
        .setCcdEnabled(true),
    );
    for (const hull of [lowerHull, upperHull]) {
      const desc = RAPIER.ColliderDesc.convexHull(hull);
      if (desc) {
        world.createCollider(desc.setFriction(0.7).setRestitution(0.25).setDensity(1), body);
      }
    }
    bodies.push(body);
  }

  let accumulator = 0;
  let held: RigidBody | undefined;
  let target: [number, number, number] = [0, 0, 0];
  const samples: Sample[] = [];

  function pullHeld(): void {
    if (!held) {
      return;
    }
    // A spring toward the target: speed grows with the gap, capped so walls still hold.
    const position = held.translation();
    let vx = (target[0] - position.x) * PULL_STIFFNESS;
    let vy = (target[1] - position.y) * PULL_STIFFNESS;
    let vz = (target[2] - position.z) * PULL_STIFFNESS;
    const speed = Math.hypot(vx, vy, vz);
    if (speed > MAX_PULL_SPEED) {
      const scale = MAX_PULL_SPEED / speed;
      vx *= scale;
      vy *= scale;
      vz *= scale;
    }
    held.setLinvel({ x: vx, y: vy, z: vz }, true);
    const spin = held.angvel();
    held.setAngvel({ x: spin.x * 0.85, y: spin.y * 0.85, z: spin.z * 0.85 }, true);
  }

  // The lid closes once every block has fallen below the top of the canvas.
  function closeLid(): void {
    if (lid) {
      return;
    }
    for (const body of bodies) {
      if (body.translation().y > size.ceiling - 0.5) {
        return;
      }
    }
    lid = addSlab(
      0,
      size.ceiling + WALL_THICKNESS / 2,
      0,
      size.width / 2 + WALL_THICKNESS,
      WALL_THICKNESS / 2,
      size.depth / 2 + WALL_THICKNESS,
    );
  }

  function step(): void {
    pullHeld();
    world.step();
    closeLid();
  }

  // A settled pile starts from the end of the fall, so nothing drops in.
  if (settled) {
    for (let i = 0; i < SETTLE_STEPS; i += 1) {
      step();
    }
  }

  return {
    bodies,
    size,
    resize(next) {
      // Walls follow the canvas. A block outside the new walls moves inside and wakes up.
      size.width = next.width;
      size.depth = next.depth;
      size.ceiling = next.ceiling;
      buildWalls();
      for (const body of bodies) {
        const position = body.translation();
        const x = Math.max(-size.width / 2 + 0.4, Math.min(size.width / 2 - 0.4, position.x));
        const z = Math.max(-size.depth / 2 + 0.4, Math.min(size.depth / 2 - 0.4, position.z));
        if (x !== position.x || z !== position.z) {
          body.setTranslation({ x, y: position.y, z }, true);
        }
        body.wakeUp();
      }
    },
    advance(delta) {
      accumulator += Math.min(delta, 0.05);
      let steps = 0;
      while (accumulator >= STEP && steps < MAX_STEPS_PER_FRAME) {
        step();
        accumulator -= STEP;
        steps += 1;
      }
      if (steps === MAX_STEPS_PER_FRAME) {
        accumulator = 0;
      }
    },
    isActive() {
      if (held) {
        return true;
      }
      for (const body of bodies) {
        if (!body.isSleeping()) {
          return true;
        }
      }
      return false;
    },
    grab(index, point) {
      held = bodies[index];
      target = point;
      samples.length = 0;
      held.wakeUp();
    },
    moveTarget(point, time) {
      target = point;
      samples.push({ time, point });
      while (samples.length > 2 && time - samples[0].time > THROW_WINDOW_MS) {
        samples.shift();
      }
    },
    release() {
      if (!held) {
        return;
      }
      // The throw velocity is the target's movement over the last moments.
      const first = samples.at(0);
      const last = samples.at(-1);
      let vx = 0;
      let vy = 0;
      let vz = 0;
      if (first && last && last.time > first.time) {
        const seconds = (last.time - first.time) / 1000;
        vx = (last.point[0] - first.point[0]) / seconds;
        vy = (last.point[1] - first.point[1]) / seconds;
        vz = (last.point[2] - first.point[2]) / seconds;
        const speed = Math.hypot(vx, vy, vz);
        if (speed > MAX_THROW_SPEED) {
          const scale = MAX_THROW_SPEED / speed;
          vx *= scale;
          vy *= scale;
          vz *= scale;
        }
      }
      held.setLinvel({ x: vx, y: vy, z: vz }, true);
      held = undefined;
    },
    dispose() {
      world.free();
    },
  };
}

/** A uniformly random rotation. */
function randomQuaternion(): { x: number; y: number; z: number; w: number } {
  const u1 = Math.random();
  const u2 = Math.random() * 2 * Math.PI;
  const u3 = Math.random() * 2 * Math.PI;
  const a = Math.sqrt(1 - u1);
  const b = Math.sqrt(u1);
  return { x: a * Math.sin(u2), y: a * Math.cos(u2), z: b * Math.sin(u3), w: b * Math.cos(u3) };
}
