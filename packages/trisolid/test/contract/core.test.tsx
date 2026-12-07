import { describe, it } from 'vitest';

describe('core contract', () => {
  describe('scene tree', () => {
    it.todo('adds the object a child component returns to the parent object');
    it.todo('adds nested children to their own parent in source order');
    it.todo('keeps Object3D children in resolved order after a reorder');
    it.todo('adds and removes objects when a Show branch toggles');
    it.todo('adds, removes and keeps objects in a For without recreating kept items');
    it.todo('adds, removes and keeps objects in a For keyed by a function');
    it.todo('skips null, undefined and boolean children');
    it.todo('warns in dev and skips a DOM node or string child');
    it.todo('runs owner cleanups child first, then takes objects off their parents');
    it.todo('takes every synced child off a scene prop when the canvas unmounts');
    it.todo('forwards ref with the created object before the first frame');
    it.todo('configures the object before its parent attaches it when nothing is pending');
    it.todo('never detaches the object when a prop changes');
  });

  describe('prop bindings', () => {
    it.todo('binds each prop with its own render effect, so one change sets only that prop');
    it.todo('leaves a prop at its last value when it becomes undefined');
    it.todo('calls set with the spread array when the target property has set');
    it.todo('calls setScalar for a number when the target property has setScalar');
    it.todo('calls set with a number when the target property has set but no setScalar');
    it.todo('calls copy for an instance of the same class');
    it.todo(
      'calls set with any other value when the target property has set, such as a color string',
    );
    it.todo('sets a plain object on an object target one key at a time with the same rules');
    it.todo('assigns any other value');
    it.todo('treats a dash in a key as part of the name, not as a path');
  });

  describe('Loading', () => {
    it.todo('attaches the 3D fallback while a prop is pending');
    it.todo('swaps the fallback for the configured object and its siblings in one update');
  });

  describe('Errored', () => {
    it.todo('attaches the 3D error fallback like any other object when a child throws');
    it.todo('swaps the error fallback for the content again after reset');
  });

  describe('useTime', () => {
    it.todo('returns the canvas time, the same for every caller, by default');
    it.todo('counts from the caller mount with from: mount');
    it.todo('updates once per rendered frame, before useFrame callbacks run');
    it.todo('advances only on frames that render in demand mode');
    it.todo('requests no frames on its own');
    it.todo('updates only the prop bindings that read it');
  });

  describe('context errors outside Canvas', () => {
    it.todo('throws "trisolid: useThree must be used inside <Canvas>"');
    it.todo('throws "trisolid: useTime must be used inside <Canvas>"');
    it.todo('throws "trisolid: useFrame must be used inside <Canvas>"');
  });

  describe('Canvas', () => {
    it.todo('renders a div holding a canvas and inserts no child result into the DOM');
    it.todo('calls onCreated once with the state');
    it.todo('sets renderer.shadowMap.enabled from shadows');
    it.todo('uses the scene prop as the state scene');
    it.todo('clamps the pixel ratio to dpr, [1, 2] by default');
    it.todo('updates size and the default camera aspect on resize');
    it.todo('disposes the renderer it created on unmount');
    it.todo('does not dispose a renderer from a gl factory, a scene prop or a camera instance');
  });

  describe('frame loop', () => {
    it.todo('runs useFrame callbacks in ascending priority order, then renders');
    it.todo('skips the canvas render when a callback has priority above 0');
    it.todo('removes a useFrame callback when its owner is disposed');
    it.todo('passes the state and the frame delta to useFrame callbacks');
    it.todo('renders in demand mode only after invalidate');
    it.todo('invalidates in demand mode after a prop change');
    it.todo('renders in never mode only on advance');
    it.todo('invalidates every mounted Canvas with the exported invalidate');
  });
});
