import type { JSX } from '@solidjs/web';
import { Match, Show, Switch, createSignal } from 'solid-js';
import { Canvas, DirectionalLight } from 'trisolid';
import { RoomLight, configureRenderer } from '../../hero/stage';
import { ResetIcon } from '../../Icons';
import { EXTRAS, type ExtraName, ExtrasInfo, ExtrasTabs } from './ExtrasPanels';
import {
  BoundsScene,
  CenterScene,
  EnvironmentScene,
  GltfScene,
  HtmlScene,
  OrbitScene,
  PointerLockScene,
  TextureScene,
} from './scenes';

const ENV_INTENSITY = 0.55;

/**
 * One canvas that shows each extra in turn. A tab swaps the scene, so the page holds one
 * WebGL context for all eight. Each tab also shows the import line and the measured size.
 */
export default function ExtrasScene(props: {
  /** False pauses the frame loop, for when the visual is off screen. */
  active: boolean;
}): JSX.Element {
  const [selected, setSelected] = createSignal<ExtraName>(EXTRAS[0].name);
  const [seed, setSeed] = createSignal(1);
  const [locked, setLocked] = createSignal(false);

  return (
    <div class="extras">
      <ExtrasTabs
        selected={selected()}
        onSelect={(name) => {
          setSelected(name);
        }}
      />
      <div class="bv-stage">
        <Canvas
          frameloop={props.active ? 'demand' : 'never'}
          dpr={[1, 2]}
          gl={{ alpha: true, antialias: true }}
          onCreated={configureRenderer}
        >
          <RoomLight intensity={ENV_INTENSITY} />
          <DirectionalLight position={[4, 6, 5]} intensity={2.2} />
          <Switch>
            <Match when={selected() === 'bounds'}>
              <Show when={seed()} keyed>
                {(value) => <BoundsScene seed={value} />}
              </Show>
            </Match>
            <Match when={selected() === 'center'}>
              <CenterScene />
            </Match>
            <Match when={selected() === 'environment'}>
              <EnvironmentScene />
            </Match>
            <Match when={selected() === 'gltf'}>
              <GltfScene />
            </Match>
            <Match when={selected() === 'html'}>
              <HtmlScene />
            </Match>
            <Match when={selected() === 'orbit-controls'}>
              <OrbitScene />
            </Match>
            <Match when={selected() === 'pointer-lock-controls'}>
              <PointerLockScene
                onLockChange={(value) => {
                  setLocked(value);
                }}
              />
            </Match>
            <Match when={selected() === 'texture'}>
              <TextureScene />
            </Match>
          </Switch>
        </Canvas>
        <Show when={selected() === 'bounds'}>
          <button
            type="button"
            class="button extras-action"
            data-size="sm"
            onClick={() => {
              setSeed((value) => value + 1);
            }}
          >
            <ResetIcon />
            Shuffle
          </button>
        </Show>
        <Show when={selected() === 'orbit-controls'}>
          <p class="extras-hint">Drag to orbit</p>
        </Show>
        <Show when={selected() === 'pointer-lock-controls'}>
          <p class="extras-hint" data-locked={locked() ? 'true' : 'false'}>
            {locked() ? 'Esc to exit' : 'Click to look around'}
          </p>
        </Show>
      </div>
      <ExtrasInfo selected={selected()} />
    </div>
  );
}
