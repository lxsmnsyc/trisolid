import type { Camera, Face, Intersection, Object3D, Ray, Vector2, Vector3 } from 'three';

export interface ThreeEvent<E extends Event> {
  nativeEvent: E;
  object: Object3D;
  eventObject: Object3D;
  point: Vector3;
  distance: number;
  face?: Face | null;
  uv?: Vector2;
  instanceId?: number;
  intersections: Intersection[];
  ray: Ray;
  camera: Camera;
  /** Pointer position in normalized device coordinates. */
  pointer: Vector2;
  stopPropagation(): void;
}

export interface EventProps {
  onClick?: (event: ThreeEvent<MouseEvent>) => void;
  onDoubleClick?: (event: ThreeEvent<MouseEvent>) => void;
  onContextMenu?: (event: ThreeEvent<MouseEvent>) => void;
  onPointerDown?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerUp?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerMove?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOver?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerEnter?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerLeave?: (event: ThreeEvent<PointerEvent>) => void;
  onWheel?: (event: ThreeEvent<WheelEvent>) => void;
}
