import { describe, it } from 'vitest';

describe('instances contract', () => {
  it.todo('creates an InstancedMesh with limit as its buffer size');
  it.todo('draws as many instances as there are Instance children');
  it.todo('draws only range instances when range is set');
  it.todo('updates the instance matrix when an Instance position changes');
  it.todo('updates the instance color when an Instance color changes');
  it.todo('gives each Instance an index in the order its children resolve');
  it.todo('writes matrices and colors from one render effect per Instance prop');
  it.todo('sets count to the number of Instance children');
  it.todo('never adds an Instance object to the scene');
  it.todo('routes a click on an instance to the handlers of the Instance with that instanceId');
});
