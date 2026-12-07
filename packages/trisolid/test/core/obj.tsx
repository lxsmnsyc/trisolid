import type { JSX } from '@solidjs/web';
import { children, onCleanup, untrack } from 'solid-js';
import type { Material } from 'three';
import { BufferGeometry, Mesh, MeshBasicMaterial, Object3D } from 'three';
import { bindProps } from '../../src/core/bind-props';
import { setAttach, syncChildren } from '../../src/core/sync-children';
import type { Attach, Object3DProps } from '../../src/core/types';

const NO_SKIP: ReadonlySet<string> = new Set();

/**
 * A minimal object component for core tests, built the way core-api v4 says every object
 * component is: bind props, sync children, return the object. `log` records cleanups.
 */
export function Obj(props: Object3DProps<Object3D> & { log?: string[] }): JSX.Element {
  const object = new Object3D();
  bindProps(object, props, new Set(['log']));
  syncChildren(
    object,
    children(() => props.children),
  );
  onCleanup(() => {
    // The log array is fixed for the life of the component.
    // oxlint-disable-next-line solid/reactivity
    props.log?.push(`dispose ${object.name}`);
  });
  return object;
}

/** A mesh component for attach tests. */
export function TestMesh(
  props: Object3DProps<Mesh> & { geometry?: BufferGeometry; material?: Material },
): JSX.Element {
  const mesh = new Mesh();
  bindProps(mesh, props, NO_SKIP);
  syncChildren(
    mesh,
    children(() => props.children),
  );
  return mesh;
}

/** A geometry component. `attach` is recorded with `setAttach`, as create-component will. */
export function TestGeometry(props: { name?: string; attach?: Attach }): JSX.Element {
  const geometry = new BufferGeometry();
  setAttach(
    geometry,
    untrack(() => props.attach),
  );
  bindProps(geometry, props, new Set(['attach']));
  return geometry;
}

/** A material component. */
export function TestMaterial(props: { name?: string; color?: string }): JSX.Element {
  const material = new MeshBasicMaterial();
  bindProps(material, props, NO_SKIP);
  return material;
}
