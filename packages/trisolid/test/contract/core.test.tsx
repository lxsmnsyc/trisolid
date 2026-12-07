import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import {
  Errored,
  For,
  Loading,
  Show,
  createMemo,
  createRenderEffect,
  createRoot,
  createSignal,
  flush,
} from 'solid-js';
import type { Object3D } from 'three';
import {
  Color,
  DirectionalLight,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Texture,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindProps, setProp } from '../../src/core/bind-props';
import { invalidate, useFrame } from '../../src/core/loop';
import type { ThreeState } from '../../src/core/types';
import { useThree } from '../../src/core/use-three';
import { useTime } from '../../src/core/use-time';
import { mountWithLoop, stubAnimationFrames } from '../core/frame-queue';
import { Obj } from '../core/obj';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Waits for pending promises and the flush they schedule. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}

function getNames(object: Object3D): string[] {
  return object.children.map((child) => child.name);
}

/** Logs `added` and `removed` events of `object` into `log`. */
function trackParent(object: Object3D, log: string[]): void {
  object.addEventListener('added', () => {
    log.push(`added ${object.name}`);
  });
  object.addEventListener('removed', () => {
    log.push(`removed ${object.name}`);
  });
}

/** Binds `props` to `target` inside a root and returns the dispose step. */
function bindInRoot(target: object, props: object): () => void {
  return createRoot((dispose) => {
    bindProps(target, props, new Set());
    return dispose;
  });
}

describe('core contract', () => {
  describe('scene tree', () => {
    it('adds the object a child component returns to the parent object', () => {
      const view = renderCanvas(() => <Obj name="a" />);
      expect(getNames(view.scene)).toEqual(['a']);
    });

    it('adds nested children to their own parent in source order', () => {
      const view = renderCanvas(() => (
        <>
          <Obj name="a">
            <Obj name="a1" />
            <Obj name="a2" />
          </Obj>
          <Obj name="b" />
        </>
      ));
      expect(getNames(view.scene)).toEqual(['a', 'b']);
      expect(getNames(view.scene.children[0])).toEqual(['a1', 'a2']);
    });

    it('keeps Object3D children in resolved order after a reorder', () => {
      const [items, setItems] = createSignal(['a', 'b', 'c']);
      const view = renderCanvas(() => <For each={items()}>{(item) => <Obj name={item} />}</For>);
      const [a, b, c] = view.scene.children;

      setItems(['c', 'a', 'b']);
      flush();
      expect(view.scene.children).toEqual([c, a, b]);
    });

    it('adds and removes objects when a Show branch toggles', () => {
      const [on, setOn] = createSignal(true);
      const view = renderCanvas(() => (
        <>
          <Obj name="static" />
          <Show when={on()} fallback={<Obj name="off" />}>
            <Obj name="on">
              <Obj name="on1" />
            </Obj>
          </Show>
        </>
      ));
      expect(getNames(view.scene)).toEqual(['static', 'on']);

      setOn(false);
      flush();
      expect(getNames(view.scene)).toEqual(['static', 'off']);

      setOn(true);
      flush();
      expect(getNames(view.scene)).toEqual(['static', 'on']);
      expect(getNames(view.scene.children[1])).toEqual(['on1']);
    });

    it('adds, removes and keeps objects in a For without recreating kept items', () => {
      const a = { id: 'a' };
      const b = { id: 'b' };
      const c = { id: 'c' };
      const [items, setItems] = createSignal([a, b]);
      const view = renderCanvas(() => <For each={items()}>{(item) => <Obj name={item.id} />}</For>);
      const [objectA, objectB] = view.scene.children;

      setItems([b, c, a]);
      flush();
      expect(getNames(view.scene)).toEqual(['b', 'c', 'a']);
      expect(view.scene.children[0]).toBe(objectB);
      expect(view.scene.children[2]).toBe(objectA);

      setItems([c]);
      flush();
      expect(getNames(view.scene)).toEqual(['c']);
      expect(objectA.parent).toBeNull();
      expect(objectB.parent).toBeNull();
    });

    it('adds, removes and keeps objects in a For keyed by a function', () => {
      const [items, setItems] = createSignal([
        { id: 'a', name: 'a' },
        { id: 'b', name: 'b' },
      ]);
      const view = renderCanvas(() => (
        <For each={items()} keyed={(item) => item.id}>
          {(item) => <Obj name={item().name} />}
        </For>
      ));
      const [objectA] = view.scene.children;

      setItems([
        { id: 'a', name: 'a2' },
        { id: 'c', name: 'c' },
      ]);
      flush();
      expect(view.scene.children[0]).toBe(objectA);
      expect(getNames(view.scene)).toEqual(['a2', 'c']);
    });

    it('skips null, undefined and boolean children', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const view = renderCanvas(() => (
        <>
          {null}
          {undefined}
          {false}
          {true}
          <Obj name="a" />
        </>
      ));
      expect(getNames(view.scene)).toEqual(['a']);
      expect(warn).not.toHaveBeenCalled();
    });

    it('warns in dev and skips a DOM node or string child', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const view = renderCanvas(() => (
        <>
          text
          <div />
          <Obj name="a" />
        </>
      ));
      expect(getNames(view.scene)).toEqual(['a']);
      expect(warn).toHaveBeenCalledWith('trisolid: a string child was skipped');
      expect(warn).toHaveBeenCalledWith('trisolid: a DOM node child was skipped');
      expect(view.container.firstElementChild?.querySelector('div')).toBeNull();
    });

    it('runs owner cleanups child first, then takes objects off their parents', () => {
      const log: string[] = [];
      const view = renderCanvas(() => (
        <Obj
          name="a"
          log={log}
          ref={(object) => {
            trackParent(object, log);
          }}
        >
          <Obj
            name="a1"
            log={log}
            ref={(object) => {
              trackParent(object, log);
            }}
          />
        </Obj>
      ));
      log.length = 0;

      view.unmount();
      expect(log).toEqual(['dispose a1', 'dispose a', 'removed a1', 'removed a']);
    });

    it('takes every synced child off a scene prop when the canvas unmounts', () => {
      const scene = new Scene();
      const ownChild = new DirectionalLight();
      ownChild.name = 'own';
      scene.add(ownChild);
      const view = renderCanvas(
        () => (
          <>
            <Obj name="a" />
            <Obj name="b" />
          </>
        ),
        { scene },
      );
      expect(getNames(scene)).toEqual(['own', 'a', 'b']);

      view.unmount();
      expect(getNames(scene)).toEqual(['own']);
    });

    it('forwards ref with the created object before the first frame', () => {
      let received: Object3D | undefined;
      let configured = false;
      const view = renderCanvas(
        () => (
          <Obj
            name="a"
            ref={(object) => {
              received = object;
              configured = object.name === 'a';
            }}
          />
        ),
        { frameloop: 'never' },
      );
      expect(received).toBe(view.scene.children[0]);
      expect(configured).toBe(true);
      expect(view.renderer.renderCount).toBe(0);
    });

    it('configures the object before its parent attaches it when nothing is pending', () => {
      const seen: [name: string, x: number][] = [];
      renderCanvas(() => (
        <Obj
          name="a"
          position={[1, 2, 3]}
          ref={(object) => {
            object.addEventListener('added', () => {
              seen.push([object.name, object.position.x]);
            });
          }}
        />
      ));
      expect(seen).toEqual([['a', 1]]);
    });

    it('never detaches the object when a prop changes', () => {
      const [name, setName] = createSignal('a');
      const log: string[] = [];
      const view = renderCanvas(() => (
        <Obj
          name={name()}
          ref={(object) => {
            trackParent(object, log);
          }}
        />
      ));
      const object = view.scene.children[0];
      log.length = 0;

      setName('b');
      flush();
      expect(view.scene.children).toEqual([object]);
      expect(object.name).toBe('b');
      expect(log).toEqual([]);
    });
  });

  describe('prop bindings', () => {
    it('binds each prop with its own render effect, so one change sets only that prop', () => {
      const [a, setA] = createSignal(1);
      const [b] = createSignal(2);
      const sets: string[] = [];
      const target = new Proxy<Record<string, number>>(
        {},
        {
          set(object, key, value: number) {
            sets.push(`${String(key)}=${value}`);
            object[String(key)] = value;
            return true;
          },
        },
      );
      const dispose = bindInRoot(target, {
        get a() {
          return a();
        },
        get b() {
          return b();
        },
      });
      expect(sets).toEqual(['a=1', 'b=2']);

      sets.length = 0;
      setA(5);
      flush();
      expect(sets).toEqual(['a=5']);
      dispose();
    });

    it('leaves a prop at its last value when it becomes undefined', () => {
      const [name, setName] = createSignal<string | undefined>('a');
      const object = new DirectionalLight();
      const dispose = bindInRoot(object, {
        get name() {
          return name();
        },
      });
      setName(undefined);
      flush();
      expect(object.name).toBe('a');
      dispose();
    });

    it('calls set with the spread array when the target property has set', () => {
      const object = new DirectionalLight();
      const position = object.position;
      const set = vi.spyOn(position, 'set');
      setProp(object, 'position', [1, 2, 3]);
      expect(set).toHaveBeenCalledWith(1, 2, 3);
      expect(object.position).toBe(position);
      expect(position.toArray()).toEqual([1, 2, 3]);
    });

    it('calls setScalar for a number when the target property has setScalar', () => {
      const object = new DirectionalLight();
      const setScalar = vi.spyOn(object.scale, 'setScalar');
      setProp(object, 'scale', 2);
      expect(setScalar).toHaveBeenCalledWith(2);
      expect(object.scale.toArray()).toEqual([2, 2, 2]);
    });

    it('calls set with a number when the target property has set but no setScalar', () => {
      const material = new MeshBasicMaterial();
      const set = vi.spyOn(material.color, 'set');
      setProp(material, 'color', 0xff0000);
      expect(set).toHaveBeenCalledWith(0xff0000);
      expect(material.color.getHex()).toBe(0xff0000);
    });

    it('calls copy for an instance of the same class', () => {
      const object = new DirectionalLight();
      const quaternion = object.quaternion;
      const copy = vi.spyOn(quaternion, 'copy');
      const value = new Quaternion(0, 1, 0, 0);
      setProp(object, 'quaternion', value);
      expect(copy).toHaveBeenCalledWith(value);
      expect(object.quaternion).toBe(quaternion);
      expect(object.quaternion.equals(value)).toBe(true);
    });

    it('calls set with any other value when the target property has set, such as a color string', () => {
      const material = new MeshBasicMaterial();
      const color = material.color;
      setProp(material, 'color', 'orange');
      expect(material.color).toBe(color);
      expect(material.color.equals(new Color('orange'))).toBe(true);
    });

    it('sets a plain object on an object target one key at a time with the same rules', () => {
      const light = new DirectionalLight();
      const shadow = light.shadow;
      const mapSize = shadow.mapSize;
      setProp(light, 'shadow', { mapSize: [1024, 2048], bias: -0.001 });
      expect(light.shadow).toBe(shadow);
      expect(light.shadow.mapSize).toBe(mapSize);
      expect(mapSize.toArray()).toEqual([1024, 2048]);
      expect(shadow.bias).toBe(-0.001);
    });

    it('assigns an instance of another class instead of calling set', () => {
      const scene = new Scene();
      const color = new Color('red');
      scene.background = color;
      const set = vi.spyOn(color, 'set');
      const texture = new Texture();
      setProp(scene, 'background', texture);
      expect(scene.background).toBe(texture);
      expect(set).not.toHaveBeenCalled();

      setProp(scene, 'background', new Color('blue'));
      expect(scene.background).toBeInstanceOf(Color);
    });

    it('assigns any other value', () => {
      const light = new DirectionalLight();
      setProp(light, 'visible', false);
      setProp(light, 'name', 'sun');
      setProp(light, 'intensity', 3);
      expect(light.visible).toBe(false);
      expect(light.name).toBe('sun');
      expect(light.intensity).toBe(3);
    });

    it('treats a dash in a key as part of the name, not as a path', () => {
      const light = new DirectionalLight();
      setProp(light, 'shadow-mapSize', [1, 1]);
      expect(Reflect.get(light, 'shadow-mapSize')).toEqual([1, 1]);
      expect(light.shadow.mapSize.toArray()).toEqual([512, 512]);
    });
  });

  describe('Loading', () => {
    function renderPending(): {
      view: ReturnType<typeof renderCanvas>;
      data: Deferred<string>;
      log: string[];
    } {
      const data = createDeferred<string>();
      const log: string[] = [];
      const view = renderCanvas(() => {
        const name = createMemo(async () => data.promise);
        return (
          <Loading fallback={<Obj name="fallback" />}>
            <Obj name={name()} />
            <Obj name="sibling" />
          </Loading>
        );
      });

      // Each change to the scene is logged with the names it holds, and a `|` closes each
      // synchronous run, so one update shows as one group.
      let closing = false;
      function record(kind: string, child: Object3D): void {
        log.push(`${kind} ${child.name}`);
        if (!closing) {
          closing = true;
          queueMicrotask(() => {
            closing = false;
            log.push('|');
          });
        }
      }
      view.scene.addEventListener('childadded', (event) => {
        record('add', event.child);
      });
      view.scene.addEventListener('childremoved', (event) => {
        record('remove', event.child);
      });
      return { view, data, log };
    }

    it('attaches the 3D fallback while a prop is pending', async () => {
      const { view } = renderPending();
      await settle();
      expect(getNames(view.scene)).toEqual(['fallback']);
    });

    it('swaps the fallback for the configured object and its siblings in one update', async () => {
      const { view, data, log } = renderPending();
      await settle();
      log.length = 0;

      data.resolve('model');
      await settle();
      expect(getNames(view.scene)).toEqual(['model', 'sibling']);
      expect(log).toEqual(['remove fallback', 'add model', 'add sibling', '|']);
    });
  });

  describe('Errored', () => {
    function Thrower(props: { fail: Accessor<boolean> }): JSX.Element {
      const content = createMemo(() => {
        if (props.fail()) {
          throw new Error('boom');
        }
        return <Obj name="content" />;
      });
      return <>{content()}</>;
    }

    it('attaches the 3D error fallback like any other object when a child throws', () => {
      const [fail] = createSignal(true);
      const view = renderCanvas(() => (
        <Errored fallback={() => <Obj name="error" />}>
          <Thrower fail={fail} />
        </Errored>
      ));
      expect(getNames(view.scene)).toEqual(['error']);
    });

    it('swaps the error fallback for the content again after reset', () => {
      const [fail, setFail] = createSignal(true);
      let resetBoundary: (() => void) | undefined;
      const view = renderCanvas(() => (
        <Errored
          fallback={(_error, reset) => {
            resetBoundary = reset;
            return <Obj name="error" />;
          }}
        >
          <Thrower fail={fail} />
        </Errored>
      ));
      const errorObject = view.scene.children[0];

      setFail(false);
      flush();
      resetBoundary?.();
      flush();
      expect(getNames(view.scene)).toEqual(['content']);
      expect(errorObject.parent).toBeNull();
    });
  });

  describe('useTime', () => {
    it('returns the canvas time, the same for every caller, by default', () => {
      const times: Accessor<number>[] = [];
      function Reader(): JSX.Element {
        times.push(useTime());
        return null;
      }
      const view = renderCanvas(() => (
        <>
          <Reader />
          <Reader />
        </>
      ));

      view.advance(3);
      expect(times[0]()).toBeCloseTo(3 / 60, 4);
      expect(times[1]()).toBe(times[0]());
      expect(times[0]()).toBe(view.state.timer.getElapsed());
    });

    it('counts from the caller mount with from: mount', () => {
      let fromMount: Accessor<number> | undefined;
      function Reader(): JSX.Element {
        fromMount = useTime({ from: 'mount' });
        return null;
      }
      const [show, setShow] = createSignal(false);
      const view = renderCanvas(() => (
        <Show when={show()}>
          <Reader />
        </Show>
      ));
      view.advance(5);

      setShow(true);
      flush();
      expect(fromMount?.()).toBe(0);
      view.advance(2);
      expect(fromMount?.()).toBeCloseTo(2 / 60, 6);
    });

    it('updates once per rendered frame, before useFrame callbacks run', () => {
      const seen: number[] = [];
      let applies = 0;
      function Reader(): JSX.Element {
        const time = useTime();
        const state = useThree();
        createRenderEffect(time, () => {
          applies++;
        });
        useFrame(() => {
          seen.push(time() - state.timer.getElapsed());
        });
        return null;
      }
      const view = renderCanvas(() => <Reader />);
      applies = 0;

      view.advance(4);
      expect(applies).toBe(4);
      expect(seen).toEqual([0, 0, 0, 0]);
    });

    it('advances only on frames that render in demand mode', () => {
      // No `useTime` caller is mounted, since one would keep demand mode rendering.
      const frames = stubAnimationFrames();
      const view = mountWithLoop(() => null, { frameloop: 'demand' });
      frames.run(10);
      const renders = view.renderer.renderCount;
      const before = view.state.timer.getElapsed();

      frames.run(10);
      expect(view.renderer.renderCount).toBe(renders);
      expect(view.state.timer.getElapsed()).toBe(before);

      view.state.invalidate();
      frames.run(1);
      expect(view.renderer.renderCount).toBe(renders + 1);
      expect(view.state.timer.getElapsed()).toBeGreaterThan(before);
      view.dispose();
    });

    it('renders every frame in demand mode while a caller is mounted, and stops after it unmounts', () => {
      const [show, setShow] = createSignal(true);
      function Spinner(): JSX.Element {
        const time = useTime();
        return <Obj name="spinner" rotation={[0, time(), 0]} />;
      }
      const frames = stubAnimationFrames();
      const view = mountWithLoop(
        () => (
          <Show when={show()}>
            <Spinner />
          </Show>
        ),
        { frameloop: 'demand' },
      );

      frames.run(10);
      expect(view.renderer.renderCount).toBe(10);
      expect(view.state.scene.children[0].rotation.y).toBe(view.state.timer.getElapsed());

      // The unmount changes the scene, which asks for one more frame, then the loop stops.
      setShow(false);
      flush();
      frames.run(10);
      expect(view.renderer.renderCount).toBe(11);
      expect(frames.size).toBe(0);
      view.dispose();
    });

    it('updates only the prop bindings that read it', () => {
      let staticReads = 0;
      function Pair(): JSX.Element {
        const time = useTime();
        return (
          <>
            <Obj position={[time(), 0, 0]} />
            <Obj
              name={(() => {
                staticReads++;
                return 'static';
              })()}
            />
          </>
        );
      }
      const view = renderCanvas(() => <Pair />);
      staticReads = 0;

      view.advance(5);
      expect(view.scene.children[0].position.x).toBeCloseTo(5 / 60, 6);
      expect(staticReads).toBe(0);
    });
  });

  describe('context errors outside Canvas', () => {
    function runOutside(hook: () => unknown): () => void {
      return () => {
        createRoot((dispose) => {
          try {
            hook();
          } finally {
            dispose();
          }
        });
      };
    }

    it('throws "trisolid: useThree must be used inside <Canvas>"', () => {
      expect(runOutside(useThree)).toThrow('trisolid: useThree must be used inside <Canvas>');
    });

    it('throws "trisolid: useTime must be used inside <Canvas>"', () => {
      expect(runOutside(useTime)).toThrow('trisolid: useTime must be used inside <Canvas>');
    });

    it('throws "trisolid: useFrame must be used inside <Canvas>"', () => {
      expect(
        runOutside(() => {
          useFrame(() => {});
        }),
      ).toThrow('trisolid: useFrame must be used inside <Canvas>');
    });
  });

  describe('Canvas', () => {
    it('renders a div holding a canvas and inserts no child result into the DOM', () => {
      const view = renderCanvas(() => <Obj name="a" />);
      const wrapper = view.container.firstElementChild;
      expect(wrapper?.tagName).toBe('DIV');
      expect(view.container.children).toHaveLength(1);
      expect(wrapper?.children).toHaveLength(1);
      expect(wrapper?.firstElementChild).toBe(view.state.canvas);
      expect(view.state.canvas.tagName).toBe('CANVAS');
      expect(wrapper?.getAttribute('style')).toContain('position: relative');
    });

    it('calls onCreated once with the state', () => {
      const onCreated = vi.fn<(state: ThreeState) => void>();
      const view = renderCanvas(() => null, { onCreated });
      view.advance(3);
      expect(onCreated).toHaveBeenCalledTimes(1);
      expect(onCreated).toHaveBeenCalledWith(view.state);
    });

    it('sets renderer.shadowMap.enabled from shadows', () => {
      expect(renderCanvas(() => null, { shadows: true }).renderer.shadowMap.enabled).toBe(true);
      expect(renderCanvas(() => null).renderer.shadowMap.enabled).toBe(false);
    });

    it('uses the scene prop as the state scene', () => {
      const scene = new Scene();
      const view = renderCanvas(() => null, { scene });
      expect(view.scene).toBe(scene);
      view.advance();
      expect(view.renderer.renderCalls[0].scene).toBe(scene);
    });

    it('clamps the pixel ratio to dpr, [1, 2] by default', () => {
      vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(3);
      const clamped = renderCanvas(() => null);
      expect(clamped.state.dpr).toBe(2);
      expect(clamped.renderer.setPixelRatioCalls.at(-1)).toBe(2);
      expect(renderCanvas(() => null, { dpr: [1, 1.5] }).state.dpr).toBe(1.5);
      expect(renderCanvas(() => null, { dpr: 1.25 }).state.dpr).toBe(1.25);

      vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(0.5);
      expect(renderCanvas(() => null).state.dpr).toBe(1);
    });

    it('updates size and the default camera aspect on resize', () => {
      const widths: number[] = [];
      function Info(): JSX.Element {
        const three = useThree();
        createRenderEffect(
          () => three.size.width,
          (width) => {
            widths.push(width);
          },
        );
        return null;
      }
      const view = renderCanvas(() => <Info />, { width: 800, height: 600 });
      const camera = view.camera;
      if (!(camera instanceof PerspectiveCamera)) {
        throw new TypeError('expected the default PerspectiveCamera');
      }
      expect(camera.aspect).toBeCloseTo(800 / 600);

      view.resize(400, 200);
      expect(view.state.size).toEqual({ width: 400, height: 200 });
      expect(camera.aspect).toBe(2);
      expect(view.renderer.setSizeCalls.at(-1)).toEqual([400, 200, false]);
      expect(widths).toEqual([800, 400]);
    });

    it('disposes the renderer it created on unmount', () => {
      // A `gl` factory renderer is never disposed, so the created case runs with a mocked
      // `WebGLRenderer` in `test/core/canvas.test.tsx`. Here the factory case is the control.
      const view = renderCanvas(() => null);
      view.unmount();
      expect(view.renderer.disposed).toBe(false);
    });

    it('does not dispose a renderer from a gl factory, a scene prop or a camera instance', () => {
      const scene = Object.assign(new Scene(), { dispose: vi.fn() });
      const camera = Object.assign(new PerspectiveCamera(), { dispose: vi.fn() });
      const view = renderCanvas(() => null, { scene, camera });
      expect(view.camera).toBe(camera);

      view.unmount();
      expect(view.renderer.disposed).toBe(false);
      expect(scene.dispose).not.toHaveBeenCalled();
      expect(camera.dispose).not.toHaveBeenCalled();
    });
  });

  describe('frame loop', () => {
    /** Logs its priority and the render count when its callback runs. */
    function Frame(props: { priority: number; log: string[] }): JSX.Element {
      const renderer = useThree().renderer;
      // The priority and log are fixed for this test component.
      // oxlint-disable-next-line solid/reactivity
      const { priority, log } = props;
      useFrame(() => {
        // `renderCount` is on the fake renderer only, so it is read without a cast.
        log.push(`${priority} renders=${String(Reflect.get(renderer, 'renderCount'))}`);
      }, priority);
      return null;
    }

    it('runs useFrame callbacks in ascending priority order, then renders', () => {
      const log: string[] = [];
      const view = renderCanvas(() => (
        <>
          <Frame priority={0} log={log} />
          <Frame priority={-2} log={log} />
          <Frame priority={-1} log={log} />
        </>
      ));
      view.advance();
      expect(log).toEqual(['-2 renders=0', '-1 renders=0', '0 renders=0']);
      expect(view.renderer.renderCount).toBe(1);
    });

    it('skips the canvas render when a callback has priority above 0', () => {
      const log: string[] = [];
      const view = renderCanvas(() => (
        <>
          <Frame priority={1} log={log} />
          <Frame priority={0} log={log} />
        </>
      ));
      view.advance(2);
      expect(log).toEqual(['0 renders=0', '1 renders=0', '0 renders=0', '1 renders=0']);
      expect(view.renderer.renderCount).toBe(0);
    });

    it('removes a useFrame callback when its owner is disposed', () => {
      const log: string[] = [];
      const [show, setShow] = createSignal(true);
      const view = renderCanvas(() => (
        <Show when={show()}>
          <Frame priority={0} log={log} />
        </Show>
      ));
      view.advance();
      expect(log).toHaveLength(1);

      setShow(false);
      flush();
      view.advance(3);
      expect(log).toHaveLength(1);
    });

    it('skips a callback removed earlier in the same frame and keeps the rest in order', () => {
      const log: string[] = [];
      const [show, setShow] = createSignal(true);
      function Remover(): JSX.Element {
        useFrame(() => {
          log.push('remover');
          if (show()) {
            // Disposing the later callback's owner happens inside this frame.
            setShow(false);
            flush();
          }
        }, -1);
        return null;
      }
      const view = renderCanvas(() => (
        <>
          <Remover />
          <Show when={show()}>
            <Frame priority={0} log={log} />
          </Show>
          <Frame priority={0} log={log} />
        </>
      ));

      view.advance();
      expect(log).toEqual(['remover', '0 renders=0']);
      view.advance();
      expect(log).toEqual(['remover', '0 renders=0', 'remover', '0 renders=1']);
    });

    it('passes the state and the frame delta to useFrame callbacks', () => {
      const calls: [ThreeState, number][] = [];
      function Reader(): JSX.Element {
        useFrame((state, delta) => {
          calls.push([state, delta]);
        });
        return null;
      }
      const view = renderCanvas(() => <Reader />);
      view.advance(2, 0.25);
      expect(calls).toHaveLength(2);
      expect(calls[0][0]).toBe(view.state);
      expect(calls[0][1]).toBeCloseTo(0.25, 6);
      expect(calls[1][1]).toBeCloseTo(0.25, 6);
    });

    // The manual step of `renderCanvas` renders whatever the frameloop, so the frameloop
    // modes are tested through the canvas's own `requestAnimationFrame` loop.
    it('renders in demand mode only after invalidate', () => {
      const frames = stubAnimationFrames();
      const view = mountWithLoop(() => null, { frameloop: 'demand' });
      frames.run(5);
      expect(view.renderer.renderCount).toBe(1);

      frames.run(5);
      expect(view.renderer.renderCount).toBe(1);

      view.state.invalidate();
      frames.run(5);
      expect(view.renderer.renderCount).toBe(2);

      view.state.invalidate(3);
      frames.run(5);
      expect(view.renderer.renderCount).toBe(5);
      view.dispose();
    });

    it('invalidates in demand mode after a prop change', () => {
      const frames = stubAnimationFrames();
      const [x, setX] = createSignal(0);
      const view = mountWithLoop(() => <Obj position={[x(), 0, 0]} />, { frameloop: 'demand' });
      frames.run(5);
      expect(view.renderer.renderCount).toBe(1);

      setX(1);
      flush();
      frames.run(5);
      expect(view.renderer.renderCount).toBe(2);
      view.dispose();
    });

    it('renders in never mode only on advance', () => {
      const frames = stubAnimationFrames();
      const view = mountWithLoop(() => null, { frameloop: 'never' });
      view.state.invalidate();
      frames.run(5);
      expect(view.renderer.renderCount).toBe(0);

      view.state.advance();
      expect(view.renderer.renderCount).toBe(1);
      view.dispose();
    });

    it('invalidates every mounted Canvas with the exported invalidate', () => {
      const frames = stubAnimationFrames();
      const first = mountWithLoop(() => null, { frameloop: 'demand' });
      const second = mountWithLoop(() => null, { frameloop: 'demand' });
      frames.run(2);
      expect([first.renderer.renderCount, second.renderer.renderCount]).toEqual([1, 1]);

      invalidate();
      frames.run(2);
      expect([first.renderer.renderCount, second.renderer.renderCount]).toEqual([2, 2]);
      first.dispose();
      second.dispose();
    });
  });
});
