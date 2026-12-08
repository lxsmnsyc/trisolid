import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';
import { type Look, look, setLook } from './look';

type NumberKey = Exclude<keyof Look, 'lowerColor' | 'upperColor'>;

const SLIDERS: { key: NumberKey; min: number; max: number; step: number }[] = [
  { key: 'roughness', min: 0, max: 1, step: 0.01 },
  { key: 'clearcoat', min: 0, max: 1, step: 0.01 },
  { key: 'clearcoatRoughness', min: 0, max: 1, step: 0.01 },
  { key: 'envIntensity', min: 0, max: 3, step: 0.05 },
  { key: 'keyIntensity', min: 0, max: 6, step: 0.05 },
  { key: 'keyAngle', min: -180, max: 180, step: 1 },
  { key: 'shadowOpacity', min: 0, max: 1, step: 0.01 },
  { key: 'exposure', min: 0.3, max: 2.5, step: 0.05 },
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
        <span>lowerColor</span>
        <input
          type="color"
          value={look.lowerColor}
          onInput={(event) => {
            updateLook('lowerColor', event.currentTarget.value);
          }}
        />
      </label>
      <label class="hero-tune-row">
        <span>upperColor</span>
        <input
          type="color"
          value={look.upperColor}
          onInput={(event) => {
            updateLook('upperColor', event.currentTarget.value);
          }}
        />
      </label>
      <pre class="hero-tune-json">{JSON.stringify(look)}</pre>
    </form>
  );
}
