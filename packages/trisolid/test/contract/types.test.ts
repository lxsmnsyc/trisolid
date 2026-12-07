// Each expected type below is copied from the Interface block of its contract in
// `docs/roadmaps/v1/contracts/`. A change to an exported type fails here.
import type { JSX } from '@solidjs/web';
import type { Accessor, Context } from 'solid-js';
import type {
  Camera,
  Euler,
  Face,
  Intersection,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Ray,
  Scene,
  Timer,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRendererParameters,
} from 'three';
import { describe, expectTypeOf, it } from 'vitest';
import type {
  CanvasTestContext,
  CanvasTestHooks,
  ThreeContext,
  ThreeInternals,
  ThreeInternalsContext,
} from '../../src/core/context';
import type { connectEvents } from '../../src/events/connect';
import type {
  Asset,
  Canvas,
  CanvasProps,
  EulerLike,
  EulerTuple,
  EventProps,
  FrameCallback,
  Frameloop,
  LoaderClass,
  LoaderLike,
  Object3DProps,
  ParentContext,
  ScaleLike,
  Size,
  ThreeEvent,
  ThreeState,
  UseLoader,
  Vector3Like,
  Vector3Tuple,
  applyProp,
  asset,
  invalidate,
  useEvents,
  useFrame,
  useLoader,
  useObject3D,
  useParent,
  useThree,
} from '../../src/index';
import type {
  CanvasView,
  FakeRenderer,
  PointerEventType,
  PointerTarget,
  RenderCanvasOptions,
  cleanup,
  click,
  createFakeRenderer,
  firePointer,
  renderCanvas,
} from '../../src/testing/index';

describe('core-api types', () => {
  it('matches the tuple and like types', () => {
    expectTypeOf<Vector3Tuple>().toEqualTypeOf<[x: number, y: number, z: number]>();
    expectTypeOf<EulerTuple>().toEqualTypeOf<
      [x: number, y: number, z: number, order?: Euler['order']]
    >();
    expectTypeOf<Vector3Like>().toEqualTypeOf<Vector3 | Vector3Tuple>();
    expectTypeOf<EulerLike>().toEqualTypeOf<Euler | EulerTuple>();
    expectTypeOf<ScaleLike>().toEqualTypeOf<Vector3Like | number>();
    expectTypeOf<Frameloop>().toEqualTypeOf<'always' | 'demand' | 'never'>();
    expectTypeOf<Size>().toEqualTypeOf<{ width: number; height: number }>();
  });

  it('matches ThreeState', () => {
    interface Expected {
      readonly canvas: HTMLCanvasElement;
      readonly renderer: WebGLRenderer;
      readonly scene: Scene;
      readonly camera: Camera;
      readonly size: Size;
      readonly dpr: number;
      readonly timer: Timer;
      readonly frameloop: Frameloop;
      invalidate(frames?: number): void;
      advance(timestamp?: number): void;
    }
    expectTypeOf<ThreeState>().toEqualTypeOf<Expected>();
  });

  it('matches FrameCallback', () => {
    expectTypeOf<FrameCallback>().toEqualTypeOf<
      (state: ThreeState, delta: number, frame?: XRFrame) => void
    >();
  });

  it('matches CanvasProps', () => {
    interface Expected {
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
    expectTypeOf<CanvasProps>().toEqualTypeOf<Expected>();
  });

  it('matches Object3DProps', () => {
    interface Expected<T extends Object3D> extends EventProps {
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
    expectTypeOf<Object3DProps<Mesh>>().toEqualTypeOf<Expected<Mesh>>();
    expectTypeOf<Object3DProps<Object3D>>().toEqualTypeOf<Expected<Object3D>>();
  });

  it('matches the exported functions and ParentContext', () => {
    expectTypeOf<typeof Canvas>().toEqualTypeOf<(props: CanvasProps) => JSX.Element>();
    expectTypeOf<typeof useThree>().toEqualTypeOf<() => ThreeState>();
    expectTypeOf<typeof useFrame>().toEqualTypeOf<
      (callback: FrameCallback, priority?: number) => void
    >();
    expectTypeOf<typeof invalidate>().toEqualTypeOf<(frames?: number) => void>();
    expectTypeOf<typeof ParentContext>().toEqualTypeOf<Context<Object3D>>();
    expectTypeOf<typeof useParent>().toEqualTypeOf<() => Object3D>();
    expectTypeOf<typeof useObject3D>().toEqualTypeOf<
      <T extends Object3D>(create: () => T, props: Object3DProps<T>) => T
    >();
    expectTypeOf<typeof applyProp>().toEqualTypeOf<
      (target: object, key: string, value: unknown) => void
    >();
  });

  it('matches the internal interface', () => {
    expectTypeOf<typeof ThreeContext>().toEqualTypeOf<Context<ThreeState>>();
    expectTypeOf<ThreeInternals>().toEqualTypeOf<{
      setDefaultCamera(camera: Camera): () => void;
    }>();
    expectTypeOf<typeof ThreeInternalsContext>().toEqualTypeOf<Context<ThreeInternals>>();
    expectTypeOf<CanvasTestHooks>().toEqualTypeOf<{
      size: Size;
      onReady(step: (delta: number) => void): void;
    }>();
    expectTypeOf<typeof CanvasTestContext>().toEqualTypeOf<Context<CanvasTestHooks | null>>();
    expectTypeOf<typeof connectEvents>().toEqualTypeOf<
      (state: ThreeState, props: Pick<CanvasProps, 'onPointerMissed'>) => () => void
    >();
  });
});

describe('events-api types', () => {
  it('matches ThreeEvent', () => {
    interface Expected<E extends Event> {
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
      pointer: Vector2;
      stopPropagation(): void;
    }
    expectTypeOf<ThreeEvent<MouseEvent>>().toEqualTypeOf<Expected<MouseEvent>>();
    expectTypeOf<ThreeEvent<PointerEvent>>().toEqualTypeOf<Expected<PointerEvent>>();
  });

  it('matches EventProps', () => {
    interface Expected {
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
    expectTypeOf<EventProps>().toEqualTypeOf<Expected>();
  });

  it('matches useEvents', () => {
    expectTypeOf<typeof useEvents>().toEqualTypeOf<
      (object: Object3D, handlers: EventProps) => void
    >();
  });
});

describe('loader-api types', () => {
  class Model {
    name = '';
  }
  class ModelLoader {
    path = '';
    async loadAsync(url: string): Promise<Model> {
      const model = new Model();
      model.name = await Promise.resolve(`${this.path}${url}`);
      return model;
    }
  }

  it('matches LoaderLike, LoaderClass and Asset', () => {
    expectTypeOf<LoaderLike<Model>>().toEqualTypeOf<{
      loadAsync(url: string, onProgress?: (event: ProgressEvent) => void): Promise<Model>;
    }>();
    expectTypeOf<LoaderClass<Model>>().toEqualTypeOf<
      // oxlint-disable-next-line typescript/no-explicit-any
      new (...args: any[]) => LoaderLike<Model>
    >();
    expectTypeOf<Asset<Model>>().toEqualTypeOf<{
      readonly url: string;
      readonly Loader: LoaderClass<Model>;
      readonly extend?: (loader: LoaderLike<Model>) => void;
    }>();
  });

  it('matches asset', () => {
    expectTypeOf<typeof asset<typeof ModelLoader>>().toEqualTypeOf<
      (
        Loader: typeof ModelLoader,
        url: string,
        extend?: (loader: ModelLoader) => void,
      ) => Asset<Model>
    >();
  });

  // Never called: the stubs throw. Only the types of the calls are checked.
  function checkOverloads(load: UseLoader, handle: Asset<Model>): void {
    expectTypeOf(load(handle)).toEqualTypeOf<Accessor<Model>>();
    expectTypeOf(load(() => handle)).toEqualTypeOf<Accessor<Model>>();
    expectTypeOf(load([handle])).toEqualTypeOf<Accessor<Model[]>>();
    expectTypeOf(load(() => [handle])).toEqualTypeOf<Accessor<Model[]>>();
    expectTypeOf(load(ModelLoader, '/a')).toEqualTypeOf<Accessor<Model>>();
    expectTypeOf(load(ModelLoader, () => '/a')).toEqualTypeOf<Accessor<Model>>();
    expectTypeOf(load(ModelLoader, ['/a'])).toEqualTypeOf<Accessor<Model[]>>();
    expectTypeOf(load(ModelLoader, () => ['/a'])).toEqualTypeOf<Accessor<Model[]>>();
    load(ModelLoader, '/a', (loader) => {
      expectTypeOf(loader).toEqualTypeOf<ModelLoader>();
    });
    load.preload(ModelLoader, '/a', (loader) => {
      expectTypeOf(loader).toEqualTypeOf<ModelLoader>();
    });
    load.preload([handle]);
    load.clear(ModelLoader, ['/a']);
    load.clear(handle);
  }

  it('matches useLoader and every UseLoader overload', () => {
    expectTypeOf<typeof useLoader>().toEqualTypeOf<UseLoader>();
    expectTypeOf(checkOverloads).toBeFunction();
  });
});

describe('testing-api types', () => {
  it('matches FakeRenderer and createFakeRenderer', () => {
    expectTypeOf<FakeRenderer>().toExtend<WebGLRenderer>();
    expectTypeOf<FakeRenderer['renderCount']>().toEqualTypeOf<number>();
    expectTypeOf<Omit<FakeRenderer, 'renderCount'>>().toEqualTypeOf<
      Omit<WebGLRenderer, 'renderCount'>
    >();
    expectTypeOf<typeof createFakeRenderer>().toEqualTypeOf<() => FakeRenderer>();
  });

  it('matches RenderCanvasOptions and CanvasView', () => {
    interface ExpectedOptions extends Omit<CanvasProps, 'children' | 'gl'> {
      width?: number;
      height?: number;
    }
    expectTypeOf<RenderCanvasOptions>().toEqualTypeOf<ExpectedOptions>();
    interface ExpectedView {
      readonly state: ThreeState;
      readonly scene: Scene;
      readonly camera: Camera;
      readonly renderer: FakeRenderer;
      readonly container: HTMLElement;
      advance(frames?: number, delta?: number): void;
      resize(width: number, height: number): void;
      unmount(): void;
    }
    expectTypeOf<CanvasView>().toEqualTypeOf<ExpectedView>();
  });

  it('matches renderCanvas and cleanup', () => {
    expectTypeOf<typeof renderCanvas>().toEqualTypeOf<
      (scene: () => JSX.Element, options?: RenderCanvasOptions) => CanvasView
    >();
    expectTypeOf<typeof cleanup>().toEqualTypeOf<() => void>();
  });

  it('matches the pointer types and helpers', () => {
    expectTypeOf<PointerTarget>().toEqualTypeOf<Vector3Like | { ndc: [x: number, y: number] }>();
    expectTypeOf<PointerEventType>().toEqualTypeOf<
      | 'pointerdown'
      | 'pointerup'
      | 'pointermove'
      | 'pointerleave'
      | 'click'
      | 'dblclick'
      | 'contextmenu'
      | 'wheel'
    >();
    expectTypeOf<typeof firePointer>().toEqualTypeOf<
      (view: CanvasView, type: PointerEventType, at: PointerTarget) => void
    >();
    expectTypeOf<typeof click>().toEqualTypeOf<(view: CanvasView, at: PointerTarget) => void>();
  });
});
