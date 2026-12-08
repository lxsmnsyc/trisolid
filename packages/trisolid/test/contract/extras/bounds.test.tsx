import type { JSX } from '@solidjs/web';
import { createRoot, createSignal, flush } from 'solid-js';
import type { Camera, Object3D } from 'three';
import { Box3, MathUtils, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js';
import type { MockInstance } from 'vitest';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { BoundsApi, BoundsProps } from '../../../src/extras/bounds';
import { Bounds, useBounds } from '../../../src/extras/bounds';
import { useThree } from '../../../src/core/use-three';
import { BoxGeometry, Mesh } from '../../../src/index';
import type { CanvasView } from '../../helpers/render-canvas';
import { cleanup, renderCanvas } from '../../helpers/render-canvas';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('Bounds types', () => {
  it('takes children and its options', () => {
    typecheck(() => (
      <Bounds fit observe clip margin={1.2}>
        <Mesh />
      </Bounds>
    ));
  });

  it('takes an OrbitControls instance', () => {
    expectTypeOf<BoundsProps['controls']>().toEqualTypeOf<OrbitControlsImpl | undefined>();
  });

  it('rejects a margin that is not a number', () => {
    // @ts-expect-error margin is a number
    typecheck(() => <Bounds margin="1.2" />);
  });

  it('returns refresh and fit from useBounds', () => {
    expectTypeOf(useBounds).returns.toEqualTypeOf<BoundsApi>();
    expectTypeOf<BoundsApi['refresh']>().toEqualTypeOf<(object?: Object3D) => void>();
    expectTypeOf<BoundsApi['fit']>().toEqualTypeOf<() => void>();
  });
});

afterEach(cleanup);

/** Radius of the bounding sphere of a box of side 2. */
const RADIUS = Math.sqrt(3);
const CENTER = new Vector3(10, 0, 0);
const CUBE_BOX = new Box3(new Vector3(9, -1, -1), new Vector3(11, 1, 1));

/** A box of side 2 centered on (`x`, 0, 0). */
function Cube(props: { x?: number }): JSX.Element {
  return (
    <Mesh position={[props.x ?? 10, 0, 0]}>
      <BoxGeometry args={[2, 2, 2]} />
    </Mesh>
  );
}

function mountBounds(
  props: Record<string, unknown> = {},
  options: { camera?: Camera; width?: number; height?: number } = {},
): CanvasView {
  return renderCanvas(
    () => (
      <Bounds {...props}>
        <Cube />
      </Bounds>
    ),
    options,
  );
}

/** The default camera of a view, which is a `PerspectiveCamera` unless the test passed another. */
function getPerspective(view: CanvasView): PerspectiveCamera {
  if (!(view.camera instanceof PerspectiveCamera)) {
    throw new TypeError('the view camera is not a PerspectiveCamera');
  }
  return view.camera;
}

/** Distance from the camera to the center of the box. */
function distanceTo(camera: Camera): number {
  return camera.position.distanceTo(CENTER);
}

/** The distance at which a sphere of `RADIUS` times `margin` touches the narrower field of view. */
function expectedDistance(camera: PerspectiveCamera, margin: number): number {
  const vertical = (camera.fov * MathUtils.DEG2RAD) / 2;
  const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
  return (RADIUS * margin) / Math.sin(Math.min(vertical, horizontal));
}

/** Whether all 8 corners of the box project inside the view of `camera`. */
function isInView(camera: PerspectiveCamera | OrthographicCamera, box: Box3): boolean {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        const ndc = new Vector3(x, y, z).project(camera);
        if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1 || ndc.z < -1 || ndc.z > 1) {
          return false;
        }
      }
    }
  }
  return true;
}

describe('Bounds (extras-api v3)', () => {
  it('returns a Group that attaches like any child', () => {
    const view = mountBounds({ name: 'bounds' });
    const [group] = view.scene.children;
    expect(group.type).toBe('Group');
    expect(group.name).toBe('bounds');
    expect(group.children).toHaveLength(1);
  });

  it('on mount moves the default camera so the box of its children fills the view', () => {
    const view = mountBounds();
    const camera = getPerspective(view);
    expect(camera.position.toArray()).not.toEqual([0, 0, 5]);
    expect(isInView(camera, CUBE_BOX)).toBe(true);

    // The camera looks at the center of the box, from the side it was on.
    const looking = camera.getWorldDirection(new Vector3());
    const toCenter = CENTER.clone().sub(camera.position).normalize();
    expect(looking.distanceTo(toCenter)).toBeCloseTo(0);
    expect(camera.position.x).toBeLessThan(10);
    expect(camera.position.z).toBeGreaterThan(0);
  });

  it('margin sets the space around the box, default 1.2', () => {
    const view = mountBounds();
    const camera = getPerspective(view);
    expect(distanceTo(camera)).toBeCloseTo(expectedDistance(camera, 1.2));
    cleanup();

    const wide = mountBounds({ margin: 2 });
    const wideCamera = getPerspective(wide);
    expect(distanceTo(wideCamera)).toBeCloseTo(expectedDistance(wideCamera, 2));
    cleanup();

    // At margin 1 the bounding sphere touches the narrower edge of the view.
    const tight = mountBounds({ margin: 1 });
    const tightCamera = getPerspective(tight);
    expect(distanceTo(tightCamera)).toBeCloseTo(expectedDistance(tightCamera, 1));
    expect(isInView(tightCamera, CUBE_BOX)).toBe(true);
  });

  it('fits a wide canvas by its height and a tall canvas by its width', () => {
    const wide = mountBounds({}, { width: 1600, height: 400 });
    const wideCamera = getPerspective(wide);
    expect(distanceTo(wideCamera)).toBeCloseTo(expectedDistance(wideCamera, 1.2));
    const wideDistance = distanceTo(wideCamera);
    cleanup();

    const tall = mountBounds({}, { width: 300, height: 900 });
    const tallCamera = getPerspective(tall);
    expect(distanceTo(tallCamera)).toBeCloseTo(expectedDistance(tallCamera, 1.2));
    expect(distanceTo(tallCamera)).toBeGreaterThan(wideDistance);
    expect(isInView(tallCamera, CUBE_BOX)).toBe(true);
  });

  it('fits an orthographic camera by its zoom', () => {
    const camera = new OrthographicCamera(-400, 400, 300, -300, 0.1, 1000);
    camera.position.set(0, 0, 20);
    const view = mountBounds({}, { camera });
    expect(view.camera).toBe(camera);

    // The narrower side, 600, holds the sphere diameter times the margin.
    expect(camera.zoom).toBeCloseTo(600 / (2 * RADIUS * 1.2));
    expect(isInView(camera, CUBE_BOX)).toBe(true);
  });

  it('fit (default on) fits on mount', () => {
    const on = mountBounds();
    expect(on.camera.position.toArray()).not.toEqual([0, 0, 5]);
    cleanup();

    // With `fit={false}` the camera stays until `fit()` is called.
    let api: BoundsApi | undefined;
    function Grab(): JSX.Element {
      api = useBounds();
      return null;
    }
    const off = renderCanvas(() => (
      <Bounds fit={false}>
        <Cube />
        <Grab />
      </Bounds>
    ));
    expect(off.camera.position.toArray()).toEqual([0, 0, 5]);
    api?.fit();
    expect(distanceTo(off.camera)).toBeCloseTo(expectedDistance(getPerspective(off), 1.2));
  });

  it('observe fits again on resize', () => {
    const view = mountBounds({ observe: true });
    const camera = getPerspective(view);
    const before = distanceTo(camera);

    // A narrower canvas shows less width, so the camera backs away.
    view.resize(300, 600);
    expect(distanceTo(camera)).toBeCloseTo(expectedDistance(camera, 1.2));
    expect(distanceTo(camera)).toBeGreaterThan(before);
    cleanup();

    // Without `observe` a resize leaves the camera alone.
    const quiet = mountBounds();
    const quietCamera = getPerspective(quiet);
    const position = quietCamera.position.clone();
    quiet.resize(300, 600);
    expect(quietCamera.position.toArray()).toEqual(position.toArray());
  });

  it("clip sets the camera's near and far to the box", () => {
    const view = mountBounds({ clip: true });
    const camera = getPerspective(view);
    const distance = distanceTo(camera);
    expect(camera.near).toBeCloseTo(distance - RADIUS);
    expect(camera.far).toBeCloseTo(distance + RADIUS);
    cleanup();

    const unclipped = mountBounds();
    expect(getPerspective(unclipped).near).toBe(0.1);
    expect(getPerspective(unclipped).far).toBe(1000);
  });

  it('controls moves the OrbitControls target to the box center', () => {
    const host = document.createElement('canvas');
    let controls: OrbitControlsImpl | undefined;
    let update: MockInstance | undefined;
    function Rig(): JSX.Element {
      const three = useThree();
      controls = new OrbitControlsImpl(three.camera, host);
      update = vi.spyOn(controls, 'update');
      return (
        <Bounds controls={controls}>
          <Cube />
        </Bounds>
      );
    }
    const view = renderCanvas(() => <Rig />);
    expect(controls?.target.toArray()).toEqual([10, 0, 0]);
    expect(update).toHaveBeenCalled();

    // The default camera ends up facing the target.
    const camera = getPerspective(view);
    const looking = camera.getWorldDirection(new Vector3());
    const toTarget = CENTER.clone().sub(camera.position).normalize();
    expect(looking.distanceTo(toTarget)).toBeCloseTo(0);
    expect(distanceTo(camera)).toBeCloseTo(expectedDistance(camera, 1.2));
    controls?.dispose();
  });

  it('moves the target of a rebuilt OrbitControls', () => {
    const host = document.createElement('canvas');
    const [controls, setControls] = createSignal<OrbitControlsImpl>();
    const first = new OrbitControlsImpl(new PerspectiveCamera(), host);
    const second = new OrbitControlsImpl(new PerspectiveCamera(), host);
    setControls(first);
    renderCanvas(() => (
      <Bounds controls={controls()}>
        <Cube />
      </Bounds>
    ));
    expect(first.target.toArray()).toEqual([10, 0, 0]);
    expect(second.target.toArray()).toEqual([0, 0, 0]);

    setControls(second);
    flush();
    expect(second.target.toArray()).toEqual([10, 0, 0]);
    first.dispose();
    second.dispose();
  });

  it('useBounds() inside it returns { refresh(object?), fit() }', () => {
    let api: BoundsApi | undefined;
    let mesh: Object3D | undefined;
    function Probe(): JSX.Element {
      api = useBounds();
      return null;
    }
    const view = renderCanvas(() => (
      <Bounds fit={false}>
        <Mesh
          ref={(value: Object3D) => {
            mesh = value;
          }}
          position={[10, 0, 0]}
        >
          <BoxGeometry args={[2, 2, 2]} />
        </Mesh>
        <Probe />
      </Bounds>
    ));
    expect(Object.keys(api ?? {}).toSorted()).toEqual(['fit', 'refresh']);
    const camera = getPerspective(view);

    // `refresh(object)` measures that object only, and `fit()` uses the last measure.
    mesh?.position.set(-30, 0, 0);
    api?.refresh(mesh);
    api?.fit();
    expect(camera.position.distanceTo(new Vector3(-30, 0, 0))).toBeCloseTo(
      expectedDistance(camera, 1.2),
    );
    expect(isInView(camera, new Box3(new Vector3(-31, -1, -1), new Vector3(-29, 1, 1)))).toBe(true);
  });

  it('useBounds() throws outside a Bounds', () => {
    expect(() => {
      createRoot((dispose) => {
        try {
          useBounds();
        } finally {
          dispose();
        }
      });
    }).toThrow('trisolid: useBounds must be used inside <Bounds>');
  });

  it('measures again when its resolved children change, and does not move the camera', () => {
    const [far, setFar] = createSignal(false);
    let api: BoundsApi | undefined;
    function Grab(): JSX.Element {
      api = useBounds();
      return null;
    }
    const view = renderCanvas(() => (
      <Bounds>
        <Cube />
        {far() ? <Cube x={-40} /> : null}
        <Grab />
      </Bounds>
    ));
    const camera = getPerspective(view);

    // The user moves the camera. Frames alone leave it.
    camera.position.set(1, 2, 3);
    view.advance(5);
    expect(camera.position.toArray()).toEqual([1, 2, 3]);

    // A second cube widens the box. The camera stays where the user put it.
    setFar(true);
    flush();
    expect(camera.position.toArray()).toEqual([1, 2, 3]);

    // An explicit fit uses the new box.
    api?.fit();
    const box = new Box3(new Vector3(-41, -1, -1), new Vector3(11, 1, 1));
    expect(isInView(camera, box)).toBe(true);
    expect(camera.position.toArray()).not.toEqual([1, 2, 3]);
  });

  it('the move is instant, with no animation in 0.2', () => {
    const view = mountBounds();
    const fitted = view.camera.position.clone();
    view.advance(30);
    expect(view.camera.position.toArray()).toEqual(fitted.toArray());
  });

  it('restores the camera position, near, far and the controls target when unmounted', () => {
    const host = document.createElement('canvas');
    const camera = new PerspectiveCamera(60, 1, 0.5, 200);
    camera.position.set(1, 2, 3);
    const controls = new OrbitControlsImpl(camera, host);
    controls.target.set(0, 1, 0);
    const start = camera.position.clone();
    const view = mountBounds({ controls, clip: true }, { camera });
    expect(camera.position.distanceTo(start)).toBeGreaterThan(1);
    expect(camera.near).not.toBe(0.5);
    expect(controls.target.toArray()).toEqual([10, 0, 0]);

    view.unmount();
    // The controls constructor already ran `update()`, so the start position is off by float error.
    expect(camera.position.distanceTo(start)).toBe(0);
    expect(camera.near).toBe(0.5);
    expect(camera.far).toBe(200);
    expect(controls.target.toArray()).toEqual([0, 1, 0]);
    controls.dispose();
  });

  it('leaves the camera alone when nothing moved it', () => {
    const view = mountBounds({ fit: false });
    const position = view.camera.position.clone();
    view.unmount();
    expect(view.camera.position.toArray()).toEqual(position.toArray());
  });

  it('fits again when margin changes', () => {
    const [margin, setMargin] = createSignal(1.2);
    const view = renderCanvas(() => (
      <Bounds margin={margin()}>
        <Cube />
      </Bounds>
    ));
    const camera = getPerspective(view);
    setMargin(2);
    flush();
    expect(distanceTo(camera)).toBeCloseTo(expectedDistance(camera, 2));
  });

  it('fits again when clip changes', () => {
    const [clip, setClip] = createSignal(false);
    const view = renderCanvas(() => (
      <Bounds clip={clip()}>
        <Cube />
      </Bounds>
    ));
    const camera = getPerspective(view);
    expect(camera.near).toBe(0.1);
    setClip(true);
    flush();
    expect(camera.near).toBeCloseTo(distanceTo(camera) - RADIUS);
    expect(camera.far).toBeCloseTo(distanceTo(camera) + RADIUS);
  });

  it('does not fit on a prop change with fit={false}', () => {
    const [margin, setMargin] = createSignal(1.2);
    const view = renderCanvas(() => (
      <Bounds fit={false} margin={margin()}>
        <Cube />
      </Bounds>
    ));
    setMargin(2);
    flush();
    expect(view.camera.position.toArray()).toEqual([0, 0, 5]);
  });

  it('puts the orthographic camera at a distance and clips around the sphere', () => {
    const camera = new OrthographicCamera(-400, 400, 300, -300, 0.1, 1000);
    camera.position.set(0, 0, 20);
    mountBounds({ clip: true }, { camera });
    const distance = distanceTo(camera);
    expect(distance).toBeCloseTo(RADIUS * (1 + 1.2));
    expect(camera.near).toBeCloseTo(distance - RADIUS);
    expect(camera.far).toBeCloseTo(distance + RADIUS);
  });

  it('restores the rotation of a turned perspective camera', () => {
    const camera = new PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.set(1, 2, 3);
    camera.rotation.set(0.3, 0.5, 0.1);
    const start = camera.quaternion.clone();
    const view = mountBounds({}, { camera });
    expect(camera.quaternion.angleTo(start)).toBeGreaterThan(0.1);
    view.unmount();
    expect(camera.quaternion.angleTo(start)).toBeLessThan(1e-6);
  });

  it('restores the zoom of an orthographic camera', () => {
    const camera = new OrthographicCamera(-400, 400, 300, -300, 0.1, 1000);
    camera.position.set(0, 0, 20);
    camera.zoom = 2;
    const view = mountBounds({}, { camera });
    expect(camera.zoom).not.toBe(2);
    view.unmount();
    expect(camera.zoom).toBe(2);
  });

  describe('two Bounds on one camera', () => {
    /** Mounts two `Bounds` that fit different boxes, each with its own switch. */
    function mountPair(): {
      view: CanvasView;
      start: Vector3;
      setA: (value: boolean) => void;
      setB: (value: boolean) => void;
    } {
      const [showA, setShowA] = createSignal(true);
      const [showB, setShowB] = createSignal(true);
      const view = renderCanvas(() => (
        <>
          {showA() ? (
            <Bounds>
              <Cube x={10} />
            </Bounds>
          ) : null}
          {showB() ? (
            <Bounds>
              <Cube x={-30} />
            </Bounds>
          ) : null}
        </>
      ));
      return {
        view,
        start: new Vector3(0, 0, 5),
        setA: (value) => {
          setShowA(value);
          flush();
        },
        setB: (value) => {
          setShowB(value);
          flush();
        },
      };
    }

    it('leaves the camera fitted until the last one unmounts, A first', () => {
      const { view, start, setA, setB } = mountPair();
      const fitted = view.camera.position.clone();
      expect(fitted.distanceTo(start)).toBeGreaterThan(1);
      setA(false);
      expect(view.camera.position.toArray()).toEqual(fitted.toArray());
      setB(false);
      expect(view.camera.position.toArray()).toEqual(start.toArray());
    });

    it('leaves the camera fitted until the last one unmounts, B first', () => {
      const { view, start, setA, setB } = mountPair();
      const fitted = view.camera.position.clone();
      setB(false);
      expect(view.camera.position.toArray()).toEqual(fitted.toArray());
      setA(false);
      expect(view.camera.position.toArray()).toEqual(start.toArray());
    });
  });
});
