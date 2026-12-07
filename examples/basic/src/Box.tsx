import type { JSX } from '@solidjs/web';
import type { ComponentProps } from 'solid-js';
import { Show, createSignal } from 'solid-js';
import { BoxGeometry, Mesh, MeshStandardMaterial, useTime } from 'trisolid';

/** The README box: grows on click, turns pink on hover and spins from `useTime`. */
function SpinningBox(props: ComponentProps<typeof Mesh>): JSX.Element {
  const time = useTime();
  return <StillBox {...props} rotation={[time(), 0, 0]} />;
}

/** The same box without time, so a `demand` canvas can idle. */
function StillBox(props: ComponentProps<typeof Mesh>): JSX.Element {
  const [hovered, setHovered] = createSignal(false);
  const [active, setActive] = createSignal(false);
  return (
    <Mesh
      {...props}
      scale={active() ? 1.5 : 1}
      onClick={() => setActive((value) => !value)}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <BoxGeometry args={[1, 1, 1]} />
      <MeshStandardMaterial color={hovered() ? 'hotpink' : 'orange'} />
    </Mesh>
  );
}

/** A box that spins while `animate` is on. Turning it off unmounts the `useTime` reader. */
export function Box(props: ComponentProps<typeof Mesh> & { animate?: boolean }): JSX.Element {
  return (
    <Show when={props.animate} fallback={<StillBox {...props} rotation={[0.5, 0, 0]} />}>
      <SpinningBox {...props} />
    </Show>
  );
}
