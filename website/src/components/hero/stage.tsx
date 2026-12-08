import type { JSX } from '@solidjs/web';
import { createEffect, onCleanup } from 'solid-js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { NeutralToneMapping, PMREMGenerator } from 'three';
import { type ThreeState, useThree } from 'trisolid';

/**
 * A softly lit room as the reflection source, built with three's `RoomEnvironment`.
 * It needs no download. The extras `Environment` loads files only, so this sets
 * `scene.environment` itself.
 */
export function RoomLight(props: { intensity: number }): JSX.Element {
  const three = useThree();
  const generator = new PMREMGenerator(three.renderer);
  const target = generator.fromScene(new RoomEnvironment(), 0.04);
  generator.dispose();
  three.scene.environment = target.texture;
  onCleanup(() => {
    three.scene.environment = null;
    target.dispose();
  });
  createEffect(
    () => props.intensity,
    (intensity) => {
      three.scene.environmentIntensity = intensity;
      three.invalidate(2);
    },
  );
  return null;
}

/** Neutral tone mapping keeps the colors saturated. Output stays sRGB. */
export function configureRenderer(state: ThreeState): void {
  state.renderer.toneMapping = NeutralToneMapping;
}
