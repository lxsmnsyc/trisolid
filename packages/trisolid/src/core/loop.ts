import type { Accessor } from 'solid-js';
import { createSignal, flush, onCleanup } from 'solid-js';
import type { Timer } from 'three';
import { ThreeContext } from './context';
import type { FrameCallback, Frameloop, ThreeState } from './types';
import { useCanvasContext } from './use-three';

interface Subscription {
  callback: FrameCallback;
  priority: number;
  /** Set when the owner is disposed, so a frame in progress skips it. */
  removed: boolean;
}

/** The frame loop of one `Canvas`. Internal: `Canvas` creates it, `useFrame` subscribes to it. */
export interface FrameLoop {
  /** Elapsed seconds of the canvas timer, set once per rendered frame. `useTime` reads it. */
  time: Accessor<number>;
  /**
   * Marks one `useTime` caller as mounted. While any is mounted, `demand` mode renders every
   * frame. Returns the step that releases it.
   */
  holdTime(): () => void;
  /** Adds a callback in ascending priority order. Returns the step that removes it. */
  subscribe(callback: FrameCallback, priority: number): () => void;
  /** Requests at least `frames` more frames in `demand` mode. Does nothing in the other modes. */
  invalidate(frames?: number): void;
  /** Whether the next tick would draw a frame. For `trisolid/testing`. */
  framePending(): boolean;
  /** Runs one frame now, whatever the frameloop. */
  advance(timestamp?: number): void;
  /** Runs one frame with a fixed delta in seconds, whatever the frameloop. For `CanvasTestContext`. */
  step(delta: number): void;
  /** Gives the loop the state its callbacks receive, and registers it for `useFrame`. */
  connect(state: ThreeState): void;
  setFrameloop(mode: Frameloop): void;
  dispose(): void;
}

export interface FrameLoopOptions {
  timer: Timer;
  render(): void;
  /** True when a test drives the loop with `step`, so no `requestAnimationFrame` is used. */
  manual: boolean;
}

/** At most this many frames can be pending in `demand` mode. */
const MAX_PENDING_FRAMES = 60;

const mountedLoops = new Set<FrameLoop>();
const loopsByState = new WeakMap<ThreeState, FrameLoop>();

/** Creates the loop of one canvas. The caller calls `connect`, then `setFrameloop` to start it. */
export function createFrameLoop(options: FrameLoopOptions): FrameLoop {
  const { timer } = options;
  // A frame iterates the live array. An edit during a frame copies it first, so the frame
  // keeps walking the array it started with.
  let subscriptions: Subscription[] = [];
  let iterating = 0;
  let copied = false;
  const [time, setTime] = createSignal(0, { ownedWrite: true });
  let state: ThreeState | undefined;
  let mode: Frameloop = 'never';
  let pendingFrames = 0;
  let timeHolders = 0;
  let handle: number | undefined;
  let settingTime = false;
  let disposed = false;

  // The timer starts now, with an elapsed time of exactly 0: the first update runs at
  // timescale 0, so it moves the timer's clock without adding to the elapsed time.
  let lastTimestamp = performance.now();
  const timescale = timer.getTimescale();
  timer.setTimescale(0).update(lastTimestamp).setTimescale(timescale);

  /**
   * Whether the next tick renders. This and `holdTime` hold the demand-mode rule of `useTime`:
   * a mounted `useTime` caller keeps `demand` mode rendering every frame.
   */
  function shouldTick(): boolean {
    if (mode === 'always') {
      return true;
    }
    return mode === 'demand' && (pendingFrames > 0 || timeHolders > 0);
  }

  /**
   * Sets the `useTime` signal and applies the bindings that read it. They call `invalidate`,
   * which the frame in progress already covers, so those calls are ignored.
   */
  function publishTime(seconds: number): void {
    settingTime = true;
    try {
      setTime(seconds);
      flush();
    } finally {
      settingTime = false;
    }
  }

  function runFrame(timestamp: number): void {
    // Timestamps never go back, so a rAF time older than the start gives a delta of 0.
    lastTimestamp = Math.max(timestamp, lastTimestamp);
    timer.update(lastTimestamp);
    publishTime(timer.getElapsed());

    // Callbacks run in ascending priority. One removed during this frame is skipped.
    const delta = timer.getDelta();
    let takeover = false;
    const list = subscriptions;
    iterating++;
    try {
      for (const subscription of list) {
        if (subscription.removed) {
          continue;
        }
        if (subscription.priority > 0) {
          takeover = true;
        }
        if (state) {
          subscription.callback(state, delta);
        }
      }
    } finally {
      iterating--;
      if (iterating === 0) {
        copied = false;
      }
    }

    if (!takeover) {
      options.render();
    }
  }

  /** Returns the subscription array to edit, copying it once while a frame iterates it. */
  function getEditableSubscriptions(): Subscription[] {
    if (iterating > 0 && !copied) {
      subscriptions = subscriptions.slice();
      copied = true;
    }
    return subscriptions;
  }

  function tick(timestamp: number): void {
    handle = undefined;

    // A throwing callback or render must not stop the loop, so the next frame is scheduled
    // before the error leaves this function.
    try {
      if (!disposed && shouldTick()) {
        if (pendingFrames > 0) {
          pendingFrames--;
        }
        runFrame(timestamp);
      }
    } finally {
      schedule();
    }
  }

  function schedule(): void {
    if (options.manual || disposed || handle !== undefined || !shouldTick()) {
      return;
    }
    if (typeof requestAnimationFrame === 'function') {
      handle = requestAnimationFrame(tick);
    }
  }

  const loop: FrameLoop = {
    time,
    holdTime() {
      timeHolders++;
      schedule();
      let held = true;
      return () => {
        if (held) {
          held = false;
          timeHolders--;
        }
      };
    },
    subscribe(callback, priority) {
      // Insert after every callback of the same or lower priority, so ties keep their order.
      const subscription: Subscription = { callback, priority, removed: false };
      const list = getEditableSubscriptions();
      let index = list.length;
      for (const [position, other] of list.entries()) {
        if (other.priority > priority) {
          index = position;
          break;
        }
      }
      list.splice(index, 0, subscription);

      return () => {
        subscription.removed = true;
        const editable = getEditableSubscriptions();
        const position = editable.indexOf(subscription);
        if (position !== -1) {
          editable.splice(position, 1);
        }
      };
    },
    invalidate(frames = 1) {
      if (disposed || settingTime || mode !== 'demand') {
        return;
      }
      pendingFrames = Math.min(MAX_PENDING_FRAMES, Math.max(pendingFrames, frames));
      schedule();
    },
    framePending() {
      return !disposed && shouldTick();
    },
    advance(timestamp) {
      if (!disposed) {
        runFrame(timestamp ?? performance.now());
      }
    },
    step(delta) {
      // The manual frame step runs one frame whatever the frameloop, and uses up a pending one.
      if (disposed) {
        return;
      }
      if (pendingFrames > 0) {
        pendingFrames--;
      }
      runFrame(lastTimestamp + delta * 1000);
    },
    connect(next) {
      state = next;
      loopsByState.set(next, loop);
    },
    setFrameloop(next) {
      mode = next;
      schedule();
    },
    dispose() {
      disposed = true;
      if (handle !== undefined) {
        cancelAnimationFrame(handle);
        handle = undefined;
      }
      subscriptions = [];
      mountedLoops.delete(loop);
    },
  };

  mountedLoops.add(loop);
  return loop;
}

/** Finds the loop of the canvas that owns `state`. Internal: `trisolid/testing` reads it. */
export function getFrameLoop(state: ThreeState): FrameLoop | undefined {
  return loopsByState.get(state);
}

/** Reads the loop of the enclosing `Canvas`. Throws `trisolid: <name> must be used inside <Canvas>`. */
export function useFrameLoop(name: string): FrameLoop {
  const state = useCanvasContext(ThreeContext, name);
  const loop = loopsByState.get(state);
  if (!loop) {
    throw new Error(`trisolid: ${name} must be used inside <Canvas>`);
  }
  return loop;
}

/**
 * Runs `callback` every frame until the owner is disposed. Callbacks run in ascending
 * `priority` order. A callback with priority above 0 takes over rendering.
 */
export function useFrame(callback: FrameCallback, priority = 0): void {
  onCleanup(useFrameLoop('useFrame').subscribe(callback, priority));
}

/** Requests `frames` frames from every mounted `Canvas`. */
export function invalidate(frames?: number): void {
  for (const loop of mountedLoops) {
    loop.invalidate(frames);
  }
}
