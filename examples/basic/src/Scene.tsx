import type { JSX } from '@solidjs/web';
import { AmbientLight, DirectionalLight, PerspectiveCamera, PointLight } from 'trisolid';
import { Balls } from './Balls';
import { Box } from './Box';
import { Field } from './Field';
import { Model } from './Model';

/** Everything inside the canvas. `animate` turns the `useTime` readers on and off. */
export function Scene(props: { animate?: boolean }): JSX.Element {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 7]} fov={50} />
      <AmbientLight intensity={0.3} />
      <DirectionalLight position={[5, 5, 5]} intensity={2} />
      <PointLight position={[-4, 2, 2]} color="skyblue" intensity={20} />
      <Box name="box" position={[-1.5, 0.5, 0]} animate={props.animate} />
      <Model animate={props.animate} />
      <Balls />
      <Field animate={props.animate} />
    </>
  );
}
