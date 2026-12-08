import fc from 'fast-check';
import { Show, createSignal, flush } from 'solid-js';
import type { Signal } from 'solid-js';
import { afterEach, describe, expect, it } from 'vitest';
import type { Vector3Tuple } from '../../src/core/types';
import type { EventProps, ThreeEvent } from '../../src/events/types';
import { cleanup, renderCanvas } from '../helpers/render-canvas';
import { fire, toClient } from './pointer';
import { Box, Group, InstancedBoxes } from './scene';

afterEach(() => {
  cleanup();
});

/**
 * The scene, all with over, out, enter and leave handlers except `C` and `D`:
 * - group `P` holds box `A`, box `B` (behind `A` and larger), and boxes `C` and `D` (`D`
 *   behind `C` and larger), which have no handlers, so their hits target `P`.
 * - `I` is an `InstancedMesh` beside `P`, with instances `I0` and `I1`.
 * `A` calls `stopPropagation` in `onPointerMove` while `stopA` is on.
 */
type Removable = 'A' | 'B' | 'C' | 'D' | 'I';
const REMOVABLES: readonly Removable[] = ['A', 'B', 'C', 'D', 'I'];
type HitName = 'A' | 'B' | 'C' | 'D' | 'I0' | 'I1';

/** Pointer positions, as world points on the front plane, and the hits there, nearest first. */
const POSITIONS: readonly { at: Vector3Tuple; hits: readonly HitName[] }[] = [
  { at: [-2, 0.2, 0.5], hits: ['A', 'B'] },
  { at: [-1, 0.2, 0.5], hits: ['B'] },
  { at: [0, 0.2, 0.5], hits: ['C', 'D'] },
  { at: [0.8, 0.2, 0.5], hits: ['D'] },
  { at: [2, 0.2, 0.5], hits: ['I0'] },
  { at: [3.5, 0.2, 0.5], hits: ['I1'] },
  { at: [0, 3, 0.5], hits: [] },
];

type Command =
  | { kind: 'move'; position: number }
  | { kind: 'leave' }
  | { kind: 'toggle'; name: Removable }
  | { kind: 'stop' };

const commandArbitrary: fc.Arbitrary<Command> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant('move' as const),
      position: fc.integer({ min: 0, max: POSITIONS.length - 1 }),
    }),
  },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('leave' as const) }) },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant('toggle' as const),
      name: fc.constantFrom(...REMOVABLES),
    }),
  },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('stop' as const) }) },
);

/** The nearest name with handlers on the path of a hit. */
function getTarget(hit: HitName): string {
  return hit === 'C' || hit === 'D' ? 'P' : hit;
}

/** The names with handlers from a target up through its ancestors. */
function getChain(target: string): string[] {
  return target === 'A' || target === 'B' ? [target, 'P'] : [target];
}

/** The removable object a name belongs to. `P` is never removed. */
function getOwner(name: string): Removable | 'P' {
  if (name.startsWith('I')) {
    return 'I';
  }
  for (const removable of REMOVABLES) {
    if (removable === name) {
      return removable;
    }
  }
  return 'P';
}

/** The plain model of the hover rules in the events outcome. */
class Oracle {
  readonly present = new Set<Removable | 'P'>(REMOVABLES);
  stopA = false;
  /** Target name to the names its over reached. */
  readonly targets = new Map<string, string[]>();
  readonly hovered = new Set<string>();
  readonly log: string[] = [];

  isPresent(hit: HitName): boolean {
    return this.present.has(getOwner(hit));
  }

  leaveExcept(keepTargets: ReadonlySet<string>, keepHovered: ReadonlySet<string>): void {
    for (const [target, path] of this.targets) {
      if (!keepTargets.has(target)) {
        this.targets.delete(target);
        for (const name of path) {
          this.log.push(`out ${name}`);
        }
      }
    }
    for (const name of this.hovered) {
      if (!keepHovered.has(name)) {
        this.hovered.delete(name);
        this.log.push(`leave ${name}`);
      }
    }
  }

  move(position: number): void {
    const hits: HitName[] = [];
    for (const hit of POSITIONS[position].hits) {
      if (this.isPresent(hit)) {
        hits.push(hit);
      }
    }

    // Leave what the pointer is no longer over.
    const allTargets = new Set<string>();
    const allHovered = new Set<string>();
    for (const hit of hits) {
      const target = getTarget(hit);
      allTargets.add(target);
      for (const name of getChain(target)) {
        allHovered.add(name);
      }
    }
    this.leaveExcept(allTargets, allHovered);

    // Walk the hits nearest first.
    const reachedTargets = new Set<string>();
    const reachedHovered = new Set<string>();
    let stopped = false;
    walk: for (const hit of hits) {
      const target = getTarget(hit);
      reachedTargets.add(target);
      if (!this.targets.has(target)) {
        const path = getChain(target);
        this.targets.set(target, path);
        for (const name of path) {
          this.log.push(`over ${name}`);
        }
      }
      for (const name of getChain(target)) {
        if (reachedHovered.has(name)) {
          continue;
        }
        reachedHovered.add(name);
        if (!this.hovered.has(name)) {
          this.hovered.add(name);
          this.log.push(`enter ${name}`);
        }
        if (name === 'A' && this.stopA) {
          stopped = true;
          break walk;
        }
      }
    }
    if (stopped) {
      this.leaveExcept(reachedTargets, reachedHovered);
    }
  }

  leave(): void {
    this.leaveExcept(new Set(), new Set());
  }

  remove(name: Removable): void {
    this.present.delete(name);
    for (const [target, path] of this.targets) {
      let reached = false;
      for (const step of path) {
        if (getOwner(step) === name) {
          reached = true;
        }
      }
      if (reached) {
        this.targets.delete(target);
        for (const step of path) {
          this.log.push(`out ${step}`);
        }
      }
    }
    for (const hovered of this.hovered) {
      if (getOwner(hovered) === name) {
        this.hovered.delete(hovered);
        this.log.push(`leave ${hovered}`);
      }
    }
  }
}

// 300 runs of up to 40 commands, each run mounting a canvas. About 0.5 s idle, so the 5 s
// default leaves too little room on a loaded machine.
const HOVER_TIMEOUT = 30_000;

describe('hover state model', () => {
  it(
    'matches the oracle for over, out, enter and leave',
    () => {
      fc.assert(
        fc.property(fc.array(commandArbitrary, { maxLength: 40 }), (commands) => {
          const oracle = new Oracle();
          const log: string[] = [];
          const counts = new Map<string, number>();
          let stopA = false;
          const shown: Record<Removable, Signal<boolean>> = {
            A: createSignal(true),
            B: createSignal(true),
            C: createSignal(true),
            D: createSignal(true),
            I: createSignal(true),
          };

          // Handlers that log `<kind> <name>`. Instances are named by their index.
          function record(kind: string, name: string) {
            return (event: ThreeEvent<PointerEvent>): void => {
              const label = name === 'I' ? `I${event.instanceId}` : name;
              log.push(`${kind} ${label}`);
              // Over and enter count up, out and leave count down, per kind pair and name.
              const pair = kind === 'over' || kind === 'out' ? 'over' : 'enter';
              const step = kind === 'over' || kind === 'enter' ? 1 : -1;
              const key = `${pair} ${label}`;
              counts.set(key, (counts.get(key) ?? 0) + step);
            };
          }
          function handlers(name: string): EventProps {
            return {
              onPointerOver: record('over', name),
              onPointerOut: record('out', name),
              onPointerEnter: record('enter', name),
              onPointerLeave: record('leave', name),
            };
          }

          const view = renderCanvas(() => (
            <>
              <Group {...handlers('P')}>
                <Show when={shown.A[0]()}>
                  <Box
                    position={[-2, 0, 0]}
                    {...handlers('A')}
                    onPointerMove={(event) => {
                      if (stopA) {
                        event.stopPropagation();
                      }
                    }}
                  />
                </Show>
                <Show when={shown.B[0]()}>
                  <Box position={[-2, 0, -2]} scale={2} {...handlers('B')} />
                </Show>
                <Show when={shown.C[0]()}>
                  <Box position={[0, 0, 0]} />
                </Show>
                <Show when={shown.D[0]()}>
                  <Box position={[0.5, 0, -3]} scale={2} />
                </Show>
              </Group>
              <Show when={shown.I[0]()}>
                <InstancedBoxes xs={[2, 3.5]} {...handlers('I')} />
              </Show>
            </>
          ));

          for (const command of commands) {
            log.length = 0;
            oracle.log.length = 0;

            if (command.kind === 'move') {
              oracle.move(command.position);
              fire(view, 'pointermove', toClient(view, POSITIONS[command.position].at));
            } else if (command.kind === 'leave') {
              oracle.leave();
              fire(view, 'pointerleave', [0, 0]);
            } else if (command.kind === 'stop') {
              stopA = !stopA;
              oracle.stopA = stopA;
            } else if (oracle.present.has(command.name)) {
              oracle.remove(command.name);
              shown[command.name][1](false);
              flush();
            } else {
              oracle.present.add(command.name);
              shown[command.name][1](true);
              flush();
            }

            // Order inside one DOM event follows record order, so the logs compare as sets.
            expect(log.toSorted()).toEqual(oracle.log.toSorted());
          }

          // Every over has its out and every enter its leave once the pointer leaves.
          fire(view, 'pointerleave', [0, 0]);
          for (const [key, count] of counts) {
            expect(count, key).toBe(0);
          }
          view.unmount();
        }),
        { numRuns: 300 },
      );
    },
    HOVER_TIMEOUT,
  );
});
