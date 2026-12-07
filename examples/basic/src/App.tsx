import type { JSX } from '@solidjs/web';
import { createSignal } from 'solid-js';
import { Canvas } from 'trisolid';
import { Scene } from './Scene';

/**
 * The canvas runs with `frameloop="demand"`. While any component reads `useTime()`, it renders
 * every frame. The checkbox unmounts those components, and then the canvas idles until a change.
 */
export function App(): JSX.Element {
  const [animate, setAnimate] = createSignal(true);
  return (
    <div style={{ height: '100%', position: 'relative' }}>
      <Canvas frameloop="demand">
        <Scene animate={animate()} />
      </Canvas>
      <label style={{ position: 'absolute', top: '1rem', left: '1rem', color: 'white' }}>
        <input
          type="checkbox"
          checked={animate()}
          onChange={(event) => setAnimate(event.currentTarget.checked)}
        />
        animate
      </label>
    </div>
  );
}
