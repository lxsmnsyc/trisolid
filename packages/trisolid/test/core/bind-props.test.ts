import fc from 'fast-check';
import { createRoot, createSignal, flush } from 'solid-js';
import { Color, DirectionalLight, Euler, Mesh, Quaternion, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { bindProps, setProp } from '../../src/core/bind-props';
import { useEvents } from '../../src/events/use-events';

vi.mock('../../src/events/use-events', () => ({ useEvents: vi.fn() }));

describe('bindProps events', () => {
  it('passes the props of an Object3D to useEvents even with no event key yet', () => {
    const mesh = new Mesh();
    const props = { name: 'a' };
    const dispose = createRoot((done) => {
      bindProps(mesh, props, new Set());
      return done;
    });
    expect(useEvents).toHaveBeenCalledWith(mesh, props);
    expect(mesh.name).toBe('a');
    dispose();
  });

  it('does not call useEvents for a target that is not an Object3D, and never sets event keys', () => {
    vi.mocked(useEvents).mockClear();
    const target: Record<string, unknown> = {};
    const onClick = vi.fn();
    const dispose = createRoot((done) => {
      bindProps(target, { onClick, visible: true }, new Set());
      return done;
    });
    expect(useEvents).not.toHaveBeenCalled();
    expect(target).toEqual({ visible: true });
    dispose();
  });
});

const finite = fc.double({ noNaN: true, noDefaultInfinity: true, min: -1e6, max: 1e6 });
const vectorTuple = fc.tuple(finite, finite, finite);
const colorName = fc.constantFrom('orange', 'red', 'skyblue', '#336699', '#abc', 'rgb(10, 20, 30)');

describe('setProp properties', () => {
  it('leaves a vector equal to any tuple it is given', () => {
    fc.assert(
      fc.property(vectorTuple, (value) => {
        const mesh = new Mesh();
        const position = mesh.position;
        setProp(mesh, 'position', value);
        expect(mesh.position).toBe(position);
        expect(position.toArray()).toEqual(value);
      }),
    );
  });

  it('leaves every axis of a vector equal to any number it is given', () => {
    fc.assert(
      fc.property(finite, (value) => {
        const mesh = new Mesh();
        setProp(mesh, 'scale', value);
        expect(mesh.scale.toArray()).toEqual([value, value, value]);
      }),
    );
  });

  it('leaves a color equal to any color string it is given', () => {
    fc.assert(
      fc.property(colorName, (value) => {
        const light = new DirectionalLight();
        const color = light.color;
        setProp(light, 'color', value);
        expect(light.color).toBe(color);
        expect(color.equals(new Color(value))).toBe(true);
      }),
    );
  });

  it('leaves a color equal to any hex number it is given', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffff }), (value) => {
        const light = new DirectionalLight();
        setProp(light, 'color', value);
        expect(light.color.getHex()).toBe(value);
      }),
    );
  });

  it('leaves a value equal to any instance of its class without taking the instance', () => {
    fc.assert(
      fc.property(vectorTuple, fc.tuple(finite, finite, finite, finite), (v, q) => {
        const mesh = new Mesh();
        const vector = new Vector3(...v);
        const euler = new Euler(v[0] / 1e6, v[1] / 1e6, v[2] / 1e6);
        const quaternion = new Quaternion(...q);
        setProp(mesh, 'position', vector);
        setProp(mesh, 'rotation', euler);
        expect(mesh.position).not.toBe(vector);
        expect(mesh.position.equals(vector)).toBe(true);
        expect(mesh.rotation).not.toBe(euler);
        expect(mesh.rotation.equals(euler)).toBe(true);

        // The rotation and the quaternion are linked, so the quaternion is checked on its own.
        setProp(mesh, 'quaternion', quaternion);
        expect(mesh.quaternion.equals(quaternion)).toBe(true);
      }),
    );
  });

  it('reaches nested values through a plain object', () => {
    fc.assert(
      fc.property(
        fc.tuple(fc.integer({ min: 1, max: 4096 }), fc.integer({ min: 1, max: 4096 })),
        finite,
        finite,
        (mapSize, bias, near) => {
          const light = new DirectionalLight();
          const shadow = light.shadow;
          setProp(light, 'shadow', { mapSize, bias, camera: { near } });
          expect(light.shadow).toBe(shadow);
          expect(shadow.mapSize.toArray()).toEqual(mapSize);
          expect(shadow.bias).toBe(bias);
          expect(shadow.camera.near).toBe(near);
        },
      ),
    );
  });

  it('keeps the last value through any run of updates with undefined in it', () => {
    fc.assert(
      fc.property(
        fc.array(fc.option(vectorTuple, { nil: undefined }), { minLength: 1 }),
        (values) => {
          const [value, setValue] = createSignal<[number, number, number] | undefined>(values[0]);
          const mesh = new Mesh();
          const dispose = createRoot((done) => {
            bindProps(
              mesh,
              {
                get position() {
                  return value();
                },
              },
              new Set(),
            );
            return done;
          });

          // The expected value is the last tuple seen before each step.
          let expected: [number, number, number] = [0, 0, 0];
          for (const next of values) {
            setValue(next);
            flush();
            if (next) {
              expected = next;
            }
            expect(mesh.position.toArray()).toEqual(expected);
          }
          dispose();
        },
      ),
    );
  });
});
