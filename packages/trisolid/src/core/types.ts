import type { JSX } from '@solidjs/web';
import type {
  Camera,
  Euler,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Timer,
  Vector3,
  WebGLRenderer,
  WebGLRendererParameters,
} from 'three';
import type { EventProps } from '../events/types';

export type Vector3Tuple = [x: number, y: number, z: number];
export type EulerTuple = [x: number, y: number, z: number, order?: Euler['order']];
export type Vector3Like = Vector3 | Vector3Tuple;
export type EulerLike = Euler | EulerTuple;
/** A number sets all three axes. */
export type ScaleLike = Vector3Like | number;

export type Frameloop = 'always' | 'demand' | 'never';

export interface Size {
  width: number;
  height: number;
}

/** Fields are reactive: reading one in a tracking scope subscribes to it. */
export interface ThreeState {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: Camera;
  readonly size: Size;
  readonly dpr: number;
  readonly timer: Timer;
  readonly frameloop: Frameloop;
  invalidate(frames?: number): void;
  /** Renders one frame now, whatever the frameloop. */
  advance(timestamp?: number): void;
}

export type FrameCallback = (state: ThreeState, delta: number, frame?: XRFrame) => void;

export interface CanvasProps {
  children?: JSX.Element;
  camera?:
    | (Partial<Pick<PerspectiveCamera, 'fov' | 'near' | 'far' | 'zoom'>> & {
        position?: Vector3Like;
        rotation?: EulerLike;
        lookAt?: Vector3Like;
      })
    | Camera;
  gl?: WebGLRendererParameters | ((canvas: HTMLCanvasElement) => WebGLRenderer);
  frameloop?: Frameloop;
  dpr?: number | [min: number, max: number];
  shadows?: boolean;
  scene?: Scene;
  onCreated?: (state: ThreeState) => void;
  onPointerMissed?: (event: MouseEvent) => void;
  class?: string;
  style?: JSX.CSSProperties | string;
}

export interface Object3DProps<T extends Object3D> extends EventProps {
  position?: Vector3Like;
  rotation?: EulerLike;
  quaternion?: Quaternion;
  scale?: ScaleLike;
  visible?: boolean;
  name?: string;
  renderOrder?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  frustumCulled?: boolean;
  userData?: Record<string, unknown>;
  ref?: T | ((value: T) => void);
  children?: JSX.Element;
}

/**
 * Where a non-`Object3D` goes on its parent when the parent syncs its children: a key, a dotted
 * path (`attributes.position`), or a function that returns the detach step.
 */
export type Attach<P = any, S = any> = string | ((parent: P, self: S) => () => void);
