import { describe, it } from 'vitest';

describe('core contract', () => {
  describe('scene tree', () => {
    it.todo('adds a child object to the parent provided by ParentContext');
    it.todo('adds nested children to their own parent in source order');
    it.todo('removes children before their parent when the canvas unmounts');
    it.todo('adds and removes objects when a Show branch toggles');
    it.todo('adds and removes keyed objects in a For without recreating kept items');
    it.todo('creates the object once and runs create untracked');
    it.todo('forwards ref with the created object before the first frame');
    it.todo('configures the object before the first frame when nothing is pending');
    it.todo('never detaches the object when a prop changes');
    it.todo('leaves a prop at its last value when it becomes undefined');
    it.todo('sets only the props whose value changed');
  });

  describe('Loading', () => {
    it.todo('shows the 3D fallback while a prop is pending');
    it.todo('reveals the configured object and its siblings in one update when the prop lands');
  });

  describe('context errors outside Canvas', () => {
    it.todo('throws "trisolid: useThree must be used inside <Canvas>"');
    it.todo('throws "trisolid: useFrame must be used inside <Canvas>"');
    it.todo('throws "trisolid: useParent must be used inside <Canvas>"');
    it.todo('throws "trisolid: useObject3D must be used inside <Canvas>"');
  });

  describe('Canvas', () => {
    it.todo('renders a div holding a canvas and inserts no child result into the DOM');
    it.todo('warns in dev when a child resolves to a DOM node');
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

  describe('applyProp', () => {
    it.todo('calls set with the spread array when the target property has set');
    it.todo('calls setScalar for a number when the target property has setScalar');
    it.todo('calls set with a number when the target property has set but no setScalar');
    it.todo('calls copy for an instance of the same class');
    it.todo(
      'calls set with any other value when the target property has set, such as a color string',
    );
    it.todo('assigns any other value');
    it.todo('walks nested objects for a dash path such as shadow-mapSize');
  });
});
