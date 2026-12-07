import type { JSX } from '@solidjs/web';
import { children } from 'solid-js';
import { BoxGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D } from 'three';
import { bindProps } from '../../src/core/bind-props';
import { syncChildren } from '../../src/core/sync-children';
import type { Object3DProps } from '../../src/core/types';
import { useEvents } from '../../src/events/use-events';
import type { EventProps } from '../../src/events/types';

const NO_SKIP: ReadonlySet<string> = new Set();
const geometry = new BoxGeometry(1, 1, 1);
const material = new MeshBasicMaterial();

/** A unit box mesh, built the way object components are: bind props, sync children. */
export function Box(props: Object3DProps<Mesh>): JSX.Element {
  const mesh = new Mesh(geometry, material);
  bindProps(mesh, props, NO_SKIP);
  syncChildren(
    mesh,
    children(() => props.children),
  );
  return mesh;
}

/** An empty `Object3D` that holds children. */
export function Group(props: Object3DProps<Object3D>): JSX.Element {
  const group = new Object3D();
  bindProps(group, props, NO_SKIP);
  syncChildren(
    group,
    children(() => props.children),
  );
  return group;
}

/** An `InstancedMesh` of unit boxes, one instance at each x position. */
export function InstancedBoxes(
  props: Object3DProps<InstancedMesh> & { xs: readonly number[] },
): JSX.Element {
  // The positions are fixed for the life of the mesh.
  // oxlint-disable-next-line solid/reactivity
  const xs = props.xs;
  const mesh = new InstancedMesh(geometry, material, xs.length);
  for (const [index, x] of xs.entries()) {
    mesh.setMatrixAt(index, new Matrix4().makeTranslation(x, 0, 0));
  }
  mesh.computeBoundingSphere();
  bindProps(mesh, props, new Set(['xs']));
  return mesh;
}

/** A box registered with `useEvents` directly, with no `bindProps`. */
export function HookedBox(props: {
  handlers: EventProps;
  ref?: (mesh: Mesh) => void;
}): JSX.Element {
  const mesh = new Mesh(geometry, material);
  // The handler object and ref are fixed for the life of the mesh.
  // oxlint-disable-next-line solid/reactivity
  useEvents(mesh, props.handlers);
  props.ref?.(mesh);
  return mesh;
}
