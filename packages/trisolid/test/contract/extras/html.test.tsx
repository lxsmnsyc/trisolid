import type { JSX } from '@solidjs/web';
import { createSignal, flush } from 'solid-js';
import { Object3D, OrthographicCamera, PerspectiveCamera } from 'three';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { useFrame } from '../../../src/core/loop';
import { Html } from '../../../src/extras/html';
import { BoxGeometry, Mesh, MeshBasicMaterial } from '../../../src/index';
import { mountWithLoop, stubAnimationFrames } from '../../core/frame-queue';
import { cleanup, renderCanvas } from '../../helpers/render-canvas';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('Html types', () => {
  it('attaches as a child and takes its options', () => {
    typecheck(() => (
      <Mesh>
        <Html center distanceFactor={10} occlude zIndexRange={[100, 0]} class="label">
          <p>Label</p>
        </Html>
      </Mesh>
    ));
  });

  it('takes Object3D props and a style object', () => {
    typecheck(() => (
      <Html
        position={[0, 1, 0]}
        style={{ color: 'red' }}
        ref={(anchor: Object3D) => {
          expectTypeOf(anchor).toEqualTypeOf<Object3D>();
        }}
      />
    ));
  });

  it('rejects a zIndexRange that is not a pair', () => {
    // @ts-expect-error a [from, to] pair
    typecheck(() => <Html zIndexRange={[1]} />);
  });

  it('has no transform mode in 0.2', () => {
    // @ts-expect-error `transform` is not a prop in 0.2
    typecheck(() => <Html transform />);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The overlay elements `Html` mounted next to the canvas, found by their class. */
function getOverlays(container: HTMLElement, name = 'overlay'): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(`.${name}`)];
}

function getOverlay(container: HTMLElement, name = 'overlay'): HTMLElement {
  const overlay = getOverlays(container, name).at(0);
  if (overlay === undefined) {
    throw new Error(`no .${name} overlay`);
  }
  return overlay;
}

/** Reads the translate pair from an overlay transform. */
function readTranslate(element: HTMLElement): { x: number; y: number } {
  const match = /translate\(([-\d.e]+)px, ([-\d.e]+)px\)/.exec(element.style.transform);
  if (!match) {
    throw new Error(`no translate in "${element.style.transform}"`);
  }
  return { x: Number(match[1]), y: Number(match[2]) };
}

/** Reads the scale factor from an overlay transform. */
function readScale(element: HTMLElement): number {
  const match = /scale\(([-\d.e]+)\)/.exec(element.style.transform);
  return match ? Number(match[1]) : 1;
}

/** Expected pixel position of a point `depth` in front of the default camera (fov 75). */
function project(
  x: number,
  y: number,
  depth: number,
  width = 800,
  height = 600,
): { x: number; y: number } {
  const halfHeight = depth * Math.tan((75 / 2) * (Math.PI / 180));
  const halfWidth = halfHeight * (width / height);
  return {
    x: width / 2 + (x / halfWidth) * (width / 2),
    y: height / 2 - (y / halfHeight) * (height / 2),
  };
}

describe('Html (extras-api v3)', () => {
  it('returns an Object3D anchor that attaches like any child', () => {
    const view = renderCanvas(() => (
      <Mesh name="parent">
        <Html name="anchor" position={[1, 2, 3]} />
      </Mesh>
    ));
    const parent = view.scene.getObjectByName('parent');
    const anchor = view.scene.getObjectByName('anchor');
    expect(anchor).toBeInstanceOf(Object3D);
    expect(anchor?.parent).toBe(parent);
    expect(anchor?.position.toArray()).toEqual([1, 2, 3]);
  });

  it('renders its children into an overlay element next to the canvas through a portal', () => {
    const view = renderCanvas(() => (
      <Html class="overlay">
        <p>Label</p>
      </Html>
    ));
    view.advance();
    const overlay = getOverlay(view.container);
    expect(overlay.querySelector('p')?.textContent).toBe('Label');
    // Next to the canvas: the same parent element, not the document body.
    expect(overlay.parentElement).toBe(view.state.canvas.parentElement);
  });

  it("writes the anchor's projected screen position to the overlay transform each frame", () => {
    const view = renderCanvas(() => <Html class="overlay" position={[1, 0.5, 0]} />);
    view.advance();
    const overlay = getOverlay(view.container);
    const first = project(1, 0.5, 5);
    expect(readTranslate(overlay).x).toBeCloseTo(first.x, 2);
    expect(readTranslate(overlay).y).toBeCloseTo(first.y, 2);
    expect(overlay.style.visibility).toBe('visible');

    // A new size moves the same point to new pixels.
    view.resize(400, 300);
    view.advance();
    const resized = project(1, 0.5, 5, 400, 300);
    expect(readTranslate(overlay).x).toBeCloseTo(resized.x, 2);
    expect(readTranslate(overlay).y).toBeCloseTo(resized.y, 2);

    // A camera move shows up on the next frame.
    view.camera.position.set(0, 0, 10);
    view.advance();
    const moved = project(1, 0.5, 10, 400, 300);
    expect(readTranslate(overlay).x).toBeCloseTo(moved.x, 2);
    expect(readTranslate(overlay).y).toBeCloseTo(moved.y, 2);
  });

  it('writes the transform only when the projected position changed', () => {
    const view = renderCanvas(() => <Html class="overlay" position={[1, 0, 0]} />);
    view.advance();
    const overlay = getOverlay(view.container);
    let writes = 0;
    const { style } = overlay;
    const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(style), 'transform');
    Object.defineProperty(style, 'transform', {
      configurable: true,
      get: () => String(descriptor?.get?.call(style)),
      set(value: string) {
        writes += 1;
        descriptor?.set?.call(style, value);
      },
    });
    view.advance(3);
    expect(writes).toBe(0);
    view.camera.position.x = 1;
    view.advance();
    expect(writes).toBe(1);
  });

  it('runs the projection in useFrame', () => {
    // Frame callbacks run in ascending priority. Priority 10 runs after the projection (0), so
    // it sees the transform of the frame that moved the camera.
    const seen: string[] = [];
    const view = renderCanvas(() => {
      useFrame(() => {
        seen.push(document.querySelector<HTMLElement>('.overlay')?.style.transform ?? '');
      }, 10);
      return <Html class="overlay" position={[1, 0, 0]} />;
    });
    view.advance();
    seen.length = 0;
    view.camera.position.x = 1;
    view.advance();
    const expected = project(0, 0, 5);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBe(`translate(${expected.x}px, ${expected.y}px)`);
  });

  it('center centers the content on the point', () => {
    const view = renderCanvas(() => (
      <>
        <Html class="plain" position={[1, 0, 0]} />
        <Html class="centered" center position={[1, 0, 0]} />
      </>
    ));
    view.advance();
    const plain = getOverlay(view.container, 'plain');
    const centered = getOverlay(view.container, 'centered');
    expect(plain.style.transform).not.toContain('-50%');
    expect(centered.style.transform).toMatch(/translate\(-50%, -50%\)$/);
    // Both start from the same projected point.
    expect(readTranslate(centered)).toEqual(readTranslate(plain));
  });

  it('distanceFactor scales the content with distance', () => {
    const view = renderCanvas(() => <Html class="overlay" distanceFactor={10} />);
    view.advance();
    const overlay = getOverlay(view.container);
    // drei's formula: factor / (2 * tan(fov / 2) * distance).
    const unit = 2 * Math.tan((75 / 2) * (Math.PI / 180));
    expect(readScale(overlay)).toBeCloseTo(10 / (unit * 5), 3);
    view.camera.position.set(0, 0, 20);
    view.advance();
    expect(readScale(overlay)).toBeCloseTo(10 / (unit * 20), 3);
  });

  it('puts the scale before the centering shift', () => {
    const view = renderCanvas(() => <Html class="overlay" center distanceFactor={10} />);
    view.advance();
    expect(getOverlay(view.container).style.transform).toMatch(
      /^translate\(.*\) scale\(.*\) translate\(-50%, -50%\)$/,
    );
  });

  it('scales by distanceFactor times zoom on an orthographic camera', () => {
    const camera = new OrthographicCamera(-400, 400, 300, -300, 0.1, 100);
    camera.zoom = 2;
    camera.position.set(0, 0, 5);
    const view = renderCanvas(() => <Html class="overlay" distanceFactor={3} />, { camera });
    view.advance();
    expect(getOverlay(view.container).style.transform).toContain('scale(6)');
    camera.position.z = 9;
    view.advance();
    expect(getOverlay(view.container).style.transform).toContain('scale(6)');
  });

  it('clamps the z-index of labels beyond far and before near', () => {
    const view = renderCanvas(() => (
      <>
        <Html class="beyond" zIndexRange={[100, 10]} position={[0, 0, -2000]} />
        <Html class="before" zIndexRange={[100, 10]} position={[0, 0, 4.95]} />
      </>
    ));
    view.advance();
    expect(getOverlay(view.container, 'beyond').style.zIndex).toBe('10');
    expect(getOverlay(view.container, 'before').style.zIndex).toBe('100');
  });

  it('writes no z-index without zIndexRange', () => {
    const view = renderCanvas(() => <Html class="overlay" />);
    view.advance();
    expect(getOverlay(view.container).style.zIndex).toBe('');
  });

  it('hides a label closer than the near plane', () => {
    const view = renderCanvas(() => <Html class="overlay" position={[0, 0, 4.95]} />);
    view.advance();
    expect(getOverlay(view.container).style.visibility).toBe('hidden');
  });

  it('does not let a mesh that touches the anchor occlude it', () => {
    // The anchor sits 0.0005 behind the front face of the box, inside the tolerance.
    const view = renderCanvas(() => (
      <>
        <Html class="overlay" occlude position={[0, 0, 0.2495]} />
        <Mesh>
          <BoxGeometry args={[2, 2, 0.5]} />
          <MeshBasicMaterial />
        </Mesh>
      </>
    ));
    view.advance();
    expect(getOverlay(view.container).style.visibility).toBe('visible');
  });

  it('applies reactive center and zIndexRange at runtime', () => {
    const [center, setCenter] = createSignal(false);
    const [range, setRange] = createSignal<[number, number]>([100, 0]);
    const view = renderCanvas(() => (
      <Html class="overlay" center={center()} zIndexRange={range()} position={[1, 0, 0]} />
    ));
    view.advance();
    const overlay = getOverlay(view.container);
    expect(overlay.style.transform).not.toContain('-50%');
    const before = Number(overlay.style.zIndex);

    setCenter(true);
    setRange([200, 0]);
    flush();
    view.advance();
    expect(overlay.style.transform).toContain('translate(-50%, -50%)');
    expect(Math.abs(Number(overlay.style.zIndex) - before * 2)).toBeLessThanOrEqual(1);
    expect(Number(overlay.style.zIndex)).toBeGreaterThan(before);
  });

  it('rewrites only the z-index when only zIndexRange changes', () => {
    const [range, setRange] = createSignal<[number, number]>([100, 0]);
    const view = renderCanvas(() => <Html class="overlay" zIndexRange={range()} />);
    view.advance();
    const overlay = getOverlay(view.container);
    const before = overlay.style.zIndex;
    setRange([500, 0]);
    flush();
    view.advance();
    expect(Number(overlay.style.zIndex)).toBeGreaterThan(Number(before));
  });

  it('applies the style prop to the overlay', () => {
    const view = renderCanvas(() => <Html class="overlay" style={{ color: 'red' }} />);
    view.advance();
    const overlay = getOverlay(view.container);
    expect(overlay.style.color).toBe('red');
    expect(overlay.style.position).toBe('absolute');
  });

  it('requests a frame in demand mode when an option changes', () => {
    const frames = stubAnimationFrames();
    const [center, setCenter] = createSignal(false);
    const [occlude, setOcclude] = createSignal(false);
    const view = mountWithLoop(() => <Html center={center()} occlude={occlude()} />, {
      frameloop: 'demand',
    });
    frames.run(5);
    const idle = view.renderer.renderCount;
    frames.run(5);
    expect(view.renderer.renderCount).toBe(idle);

    setCenter(true);
    flush();
    frames.run(5);
    expect(view.renderer.renderCount).toBe(idle + 1);

    setOcclude(true);
    flush();
    frames.run(5);
    expect(view.renderer.renderCount).toBe(idle + 2);
    view.dispose();
  });

  it('occlude hides the content when a raycast from the camera hits another object first', () => {
    const [blocked, setBlocked] = createSignal(true);
    const view = renderCanvas(() => (
      <>
        <Html class="overlay" occlude position={[0, 0, -2]} />
        {blocked() ? (
          <Mesh position={[0, 0, 0]}>
            <BoxGeometry args={[2, 2, 0.5]} />
            <MeshBasicMaterial />
          </Mesh>
        ) : null}
      </>
    ));
    view.advance();
    const overlay = getOverlay(view.container);
    expect(overlay.style.visibility).toBe('hidden');

    setBlocked(false);
    flush();
    view.advance();
    expect(overlay.style.visibility).toBe('visible');
  });

  it('hides the content when an occluder moves in front of a still label', () => {
    let blocker: Object3D | undefined;
    const view = renderCanvas(() => (
      <>
        <Html class="overlay" occlude position={[0, 0, -2]} />
        <Mesh
          ref={(mesh) => {
            blocker = mesh;
          }}
          position={[5, 0, 0]}
        >
          <BoxGeometry args={[2, 2, 0.5]} />
          <MeshBasicMaterial />
        </Mesh>
      </>
    ));
    view.advance();
    const overlay = getOverlay(view.container);
    expect(overlay.style.visibility).toBe('visible');
    blocker?.position.set(0, 0, 0);
    view.advance();
    expect(overlay.style.visibility).toBe('hidden');
    blocker?.position.set(5, 0, 0);
    view.advance();
    expect(overlay.style.visibility).toBe('visible');
  });

  it('shows the content when the object is behind the anchor or beside the ray', () => {
    const view = renderCanvas(() => (
      <>
        <Html class="overlay" occlude position={[0, 0, 0]} />
        <Html class="overlay" occlude position={[3, 0, -2]} />
        <Mesh position={[0, 0, -3]}>
          <BoxGeometry args={[2, 2, 0.5]} />
          <MeshBasicMaterial />
        </Mesh>
      </>
    ));
    view.advance();
    const overlays = getOverlays(view.container);
    expect(overlays).toHaveLength(2);
    for (const overlay of overlays) {
      expect(overlay.style.visibility).toBe('visible');
    }
  });

  it('does not let the mesh that holds the anchor occlude it', () => {
    const view = renderCanvas(() => (
      <Mesh>
        <BoxGeometry args={[2, 2, 2]} />
        <MeshBasicMaterial />
        <Html class="overlay" occlude />
      </Mesh>
    ));
    view.advance();
    expect(getOverlay(view.container).style.visibility).toBe('visible');
  });

  it('hides the content behind the camera', () => {
    const view = renderCanvas(() => <Html class="overlay" position={[0, 0, 10]} />);
    view.advance();
    expect(getOverlay(view.container).style.visibility).toBe('hidden');
  });

  it('zIndexRange orders overlapping labels by depth', () => {
    const view = renderCanvas(() => (
      <>
        <Html class="near" zIndexRange={[100, 0]} position={[0, 0, 2]} />
        <Html class="far" zIndexRange={[100, 0]} position={[0, 0, -20]} />
      </>
    ));
    view.advance();
    const { camera } = view;
    if (!(camera instanceof PerspectiveCamera)) {
      throw new TypeError('expected the default perspective camera');
    }
    const span = camera.far - camera.near;
    const nearIndex = Number(getOverlay(view.container, 'near').style.zIndex);
    const farIndex = Number(getOverlay(view.container, 'far').style.zIndex);
    expect(nearIndex).toBeGreaterThan(farIndex);
    expect(nearIndex).toBe(Math.round(100 * (1 - (3 - camera.near) / span)));
    expect(farIndex).toBe(Math.round(100 * (1 - (25 - camera.near) / span)));
  });

  it('removes its overlay element when unmounted', () => {
    const [shown, setShown] = createSignal(true);
    const view = renderCanvas(() => (shown() ? <Html class="overlay">text</Html> : null));
    view.advance();
    expect(document.querySelectorAll('.overlay')).toHaveLength(1);
    setShown(false);
    flush();
    expect(document.querySelectorAll('.overlay')).toHaveLength(0);

    // Unmounting the whole canvas removes it too.
    const second = renderCanvas(() => <Html class="overlay">text</Html>);
    second.advance();
    expect(document.querySelectorAll('.overlay')).toHaveLength(1);
    second.unmount();
    expect(document.querySelectorAll('.overlay')).toHaveLength(0);
  });

  it('updates the DOM when a signal inside the content changes', () => {
    const [count, setCount] = createSignal(1);
    const view = renderCanvas(() => (
      <Html class="overlay">
        <p>{`count ${count()}`}</p>
      </Html>
    ));
    view.advance();
    const overlay = getOverlay(view.container);
    expect(overlay.textContent).toBe('count 1');
    setCount(2);
    flush();
    expect(overlay.textContent).toBe('count 2');
  });

  it('is screen-space only: the overlay carries a 2D transform and no matrix3d', () => {
    const view = renderCanvas(() => <Html class="overlay" position={[1, 1, 1]} />);
    view.advance();
    expect(getOverlay(view.container).style.transform).not.toContain('matrix3d');
    expect(getOverlay(view.container).style.transform).not.toContain('translate3d');
  });
});
