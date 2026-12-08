import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';
import { type Look, look, setLook } from './look';

type NumberKey = Exclude<keyof Look, 'faceColor' | 'sideColor'>;

const SLIDERS: { key: NumberKey; min: number; max: number; step: number }[] = [
  { key: 'roughness', min: 0, max: 1, step: 0.01 },
  { key: 'faceRoughness', min: 0, max: 1, step: 0.01 },
  { key: 'clearcoat', min: 0, max: 1, step: 0.01 },
  { key: 'clearcoatRoughness', min: 0, max: 1, step: 0.01 },
  { key: 'envIntensity', min: 0, max: 3, step: 0.05 },
  { key: 'keyIntensity', min: 0, max: 6, step: 0.05 },
  { key: 'keyAngle', min: -180, max: 180, step: 1 },
  { key: 'keyElevation', min: 5, max: 90, step: 1 },
  { key: 'shadowOpacity', min: 0, max: 1, step: 0.01 },
  { key: 'shadowSoftness', min: 0, max: 25, step: 0.5 },
  { key: 'exposure', min: 0.3, max: 2.5, step: 0.05 },
  { key: 'lens', min: 0, max: 2, step: 1 },
  { key: 'focus', min: 2, max: 40, step: 0.1 },
  { key: 'aperture', min: 0, max: 0.05, step: 0.0005 },
  { key: 'maxBlur', min: 0, max: 0.05, step: 0.0005 },
  { key: 'tiltFocus', min: 0, max: 1, step: 0.01 },
];

function updateLook<K extends keyof Look>(key: K, value: Look[K]): void {
  setLook((draft) => {
    draft[key] = value;
  });
}

/** A panel of live sliders for the blocks' look. Shown only with `?tune` in the URL. */
export default function Tune(): JSX.Element {
  return (
    <form
      class="hero-tune"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <For each={SLIDERS}>
        {(slider) => (
          <label class="hero-tune-row">
            <span>{slider.key}</span>
            <input
              type="range"
              min={slider.min}
              max={slider.max}
              step={slider.step}
              value={look[slider.key]}
              onInput={(event) => {
                updateLook(slider.key, Number(event.currentTarget.value));
              }}
            />
          </label>
        )}
      </For>
      <label class="hero-tune-row">
        <span>faceColor</span>
        <input
          type="color"
          value={look.faceColor}
          onInput={(event) => {
            updateLook('faceColor', event.currentTarget.value);
          }}
        />
      </label>
      <label class="hero-tune-row">
        <span>sideColor</span>
        <input
          type="color"
          value={look.sideColor}
          onInput={(event) => {
            updateLook('sideColor', event.currentTarget.value);
          }}
        />
      </label>
      <pre class="hero-tune-json">{JSON.stringify(look)}</pre>
    </form>
  );
}
