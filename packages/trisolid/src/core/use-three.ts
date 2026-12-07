import type { Context } from 'solid-js';
import { useContext } from 'solid-js';
import { ThreeContext } from './context';
import type { ThreeState } from './types';

/**
 * Reads `context`, or throws `trisolid: <name> must be used inside <Canvas>` when no `Canvas`
 * provides it. For hooks that need the canvas.
 */
export function useCanvasContext<T>(context: Context<T>, name: string): T {
  try {
    return useContext(context);
  } catch {
    throw new Error(`trisolid: ${name} must be used inside <Canvas>`);
  }
}

/** Reads the state of the enclosing `Canvas`, or `undefined` outside one. */
export function findThree(): ThreeState | undefined {
  try {
    return useContext(ThreeContext);
  } catch {
    return undefined;
  }
}

/** Reads the state of the enclosing `Canvas`. Throws outside a `Canvas`. */
export function useThree(): ThreeState {
  return useCanvasContext(ThreeContext, 'useThree');
}
