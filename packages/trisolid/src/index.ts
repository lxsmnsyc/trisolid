// core-api
export { applyProp } from './core/apply-prop';
export { Canvas } from './core/canvas';
export { ParentContext } from './core/context';
export { invalidate, useFrame } from './core/loop';
export { useObject3D } from './core/object3d';
export type {
  CanvasProps,
  EulerLike,
  EulerTuple,
  FrameCallback,
  Frameloop,
  Object3DProps,
  ScaleLike,
  Size,
  ThreeState,
  Vector3Like,
  Vector3Tuple,
} from './core/types';
export { useParent, useThree } from './core/use-three';

// events-api
export type { EventProps, ThreeEvent } from './events/types';
export { useEvents } from './events/use-events';

// primitives-api
export {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshLambertMaterial,
  MeshMatcapMaterial,
  MeshNormalMaterial,
  MeshPhongMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MeshToonMaterial,
  OctahedronGeometry,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Primitive,
  RawShaderMaterial,
  RingGeometry,
  ShaderMaterial,
  ShadowMaterial,
  ShapeGeometry,
  SphereGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  TetrahedronGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  TubeGeometry,
  WireframeGeometry,
} from './primitives/catalog';
export { createComponent } from './primitives/create-component';
export type { Attach, ThreeProps } from './primitives/create-component';
export { Instance, Instances } from './primitives/instances';

// loader-api
export { asset } from './loader/asset';
export { useLoader } from './loader/use-loader';
export type { Asset, LoaderClass, LoaderLike, UseLoader } from './loader/use-loader';
