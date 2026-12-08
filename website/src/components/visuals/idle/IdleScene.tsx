import type { JSX } from '@solidjs/web';
import { createEffect, createSignal, untrack } from 'solid-js';
import { Canvas, DirectionalLight, PerspectiveCamera, useFrame } from 'trisolid';
import { RoomLight, configureRenderer } from '../../hero/stage';
import SolidBlock from '../SolidBlock';

/** Samples per second, and how many the sparkline keeps. */
const SAMPLE_RATE = 4;
const SAMPLE_COUNT = 48;
/** The frame rate at the top of the sparkline. */
const TOP_FPS = 60;
const SPARK_WIDTH = 192;
const SPARK_HEIGHT = 36;
const ENV_INTENSITY = 0.55;

/** The points of the sparkline: time runs left to right, and 0 fps is the bottom edge. */
function createSparkPoints(samples: number[]): string {
  const points: string[] = [];
  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    const sample = samples[index - (SAMPLE_COUNT - samples.length)] ?? 0;
    const x = (index / (SAMPLE_COUNT - 1)) * SPARK_WIDTH;
    const y = SPARK_HEIGHT - 2 - (Math.min(sample, TOP_FPS) / TOP_FPS) * (SPARK_HEIGHT - 4);
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return points.join(' ');
}

/** Counts the frames the canvas renders. Each call of a `useFrame` callback is one rendered frame. */
function FrameCounter(props: { onFrame: () => void }): JSX.Element {
  useFrame(() => {
    props.onFrame();
  });
  return null;
}

/**
 * A `demand` canvas with one block and one slider. The slider sets the block's
 * `rotation` prop, and the canvas renders one frame per change. The readout
 * counts the frames the canvas renders, so it holds still while nothing moves.
 */
export default function IdleScene(props: {
  /** False pauses the frame loop and the sampling, for when the visual is off screen. */
  active: boolean;
}): JSX.Element {
  const [angle, setAngle] = createSignal(40);
  const [frames, setFrames] = createSignal(0);
  const [samples, setSamples] = createSignal<number[]>([]);
  const [fps, setFps] = createSignal(0);

  // Once a sample interval, the new frames become frames per second.
  createEffect(
    () => props.active,
    (active) => {
      if (!active) {
        return undefined;
      }
      let last = untrack(frames);
      const timer = window.setInterval(() => {
        const now = frames();
        const rate = (now - last) * SAMPLE_RATE;
        last = now;
        setFps(rate);
        setSamples((list) => [...list.slice(-(SAMPLE_COUNT - 1)), rate]);
      }, 1000 / SAMPLE_RATE);
      return () => {
        clearInterval(timer);
      };
    },
  );

  return (
    <div class="idle">
      <div class="bv-stage">
        <Canvas
          frameloop={props.active ? 'demand' : 'never'}
          dpr={[1, 2]}
          gl={{ alpha: true, antialias: true }}
          onCreated={configureRenderer}
        >
          <PerspectiveCamera makeDefault fov={32} position={[0, 0, 13]} />
          <RoomLight intensity={ENV_INTENSITY} />
          <DirectionalLight position={[4, 6, 5]} intensity={2.2} />
          <SolidBlock rotation={[0.35, (angle() * Math.PI) / 180, 0]} />
          <FrameCounter
            onFrame={() => {
              setFrames((count) => count + 1);
            }}
          />
        </Canvas>
      </div>
      <div class="bv-panel">
        <output class="idle-frames">
          frames rendered: <b>{frames()}</b>
        </output>
        <div class="idle-spark">
          <svg viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`} aria-hidden="true">
            <line x1="0" x2={SPARK_WIDTH} y1={SPARK_HEIGHT - 2} y2={SPARK_HEIGHT - 2} />
            <polyline points={createSparkPoints(samples())} />
          </svg>
          <span class="idle-fps">{fps()} fps</span>
        </div>
        <label class="bv-slider">
          <span>Rotate</span>
          <input
            type="range"
            min="0"
            max="360"
            value={angle()}
            aria-label="Rotate the block"
            onInput={(event) => {
              setAngle(event.currentTarget.valueAsNumber);
            }}
          />
        </label>
      </div>
    </div>
  );
}
