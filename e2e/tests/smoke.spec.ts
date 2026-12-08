import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Probe {
  /** Where to count orange and pink pixels (the Box). */
  warm: Rect;
  /** Where to count light blue pixels (the glTF triangle). */
  blue: Rect;
  /** A point whose color is returned. */
  point: { x: number; y: number };
}

interface PixelStats {
  colors: number;
  red: number;
  warm: number;
  blue: number;
  point: [number, number, number];
}

/** Decodes a PNG in the page and counts colors in it. */
async function readPixels(page: Page, png: Buffer, probe: Probe): Promise<PixelStats> {
  return page.evaluate(
    async ({ base64, rects }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const scratch = document.createElement('canvas');
      scratch.width = bitmap.width;
      scratch.height = bitmap.height;
      const context = scratch.getContext('2d');
      if (!context) {
        throw new Error('no 2d context');
      }
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      const seen = new Set<number>();
      let red = 0;
      let warm = 0;
      let blue = 0;
      for (let row = 0; row < bitmap.height; row++) {
        for (let column = 0; column < bitmap.width; column++) {
          const index = (row * bitmap.width + column) * 4;
          const r = data[index] ?? 0;
          const g = data[index + 1] ?? 0;
          const b = data[index + 2] ?? 0;
          seen.add((r << 16) | (g << 8) | b);
          if (r > 200 && g < 40 && b < 40) {
            red += 1;
          }
          const { warm: w, blue: l } = rects;
          // Orange and pink both have red as the strongest channel.
          if (
            column >= w.x &&
            column < w.x + w.width &&
            row >= w.y &&
            row < w.y + w.height &&
            r > 100 &&
            r >= g &&
            r >= b &&
            r - Math.min(g, b) > 50
          ) {
            warm += 1;
          }
          if (
            column >= l.x &&
            column < l.x + l.width &&
            row >= l.y &&
            row < l.y + l.height &&
            b > 150 &&
            b > r + 60
          ) {
            blue += 1;
          }
        }
      }
      const at = (Math.round(rects.point.y) * bitmap.width + Math.round(rects.point.x)) * 4;
      const point: [number, number, number] = [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0];
      return { colors: seen.size, red, warm, blue, point };
    },
    { base64: png.toString('base64'), rects: probe },
  );
}

async function shoot(canvas: Locator): Promise<Buffer> {
  return canvas.screenshot();
}

/** Polls until two consecutive shots are equal, then returns the last one. */
async function settle(canvas: Locator): Promise<Buffer> {
  let previous = await shoot(canvas);
  await expect
    .poll(
      async () => {
        const next = await shoot(canvas);
        const same = next.equals(previous);
        previous = next;
        return same;
      },
      { timeout: 10_000, message: 'the canvas never stopped changing' },
    )
    .toBe(true);
  return previous;
}

/**
 * Screen position of the Box center. It follows examples/basic/src/Scene.tsx: the Box is at world
 * (-1.5, 0.5, 0) and the PerspectiveCamera is at (0, 0, 7) with a 50 degree fov. Change either
 * there and this must change too.
 */
function boxCenter(width: number, height: number): { x: number; y: number } {
  const halfHeight = Math.tan((25 * Math.PI) / 180) * 7;
  const halfWidth = halfHeight * (width / height);
  return {
    x: width / 2 + (-1.5 / halfWidth) * (width / 2),
    y: height / 2 - (0.5 / halfHeight) * (height / 2),
  };
}

test('renders the basic example in real WebGL', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(`console: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    problems.push(`page: ${error.message}`);
  });

  const gltf = page.waitForResponse((response) => response.url().endsWith('/triangle.gltf'));
  await page.goto('/');
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCount(1);

  // The renderer made a WebGL 2 context. `getContext` returns it, and null for another type.
  const hasWebgl2 = await canvas.evaluate((element) => {
    if (!(element instanceof HTMLCanvasElement)) {
      return false;
    }
    const context = element.getContext('webgl2');
    return context !== null && !context.isContextLost();
  });
  expect(hasWebgl2).toBe(true);

  // The glTF request succeeded.
  expect((await gltf).status()).toBe(200);
  await page.waitForLoadState('networkidle');

  const size = page.viewportSize();
  if (!size) {
    throw new Error('no viewport');
  }
  const box = boxCenter(size.width, size.height);
  const probe: Probe = {
    warm: { x: box.x - 140, y: box.y - 140, width: 280, height: 280 },
    // The triangle is at the world origin, the middle of the canvas.
    blue: { x: size.width / 2 - 80, y: size.height / 2 - 80, width: 160, height: 160 },
    point: box,
  };

  // The white wireframe loading fallback is gone once light blue triangle pixels show up.
  await expect
    .poll(async () => (await readPixels(page, await shoot(canvas), probe)).blue, {
      timeout: 10_000,
      message: 'the triangle never rendered',
    })
    .toBeGreaterThan(0);

  // The frame holds many colors, and none of them is the red error fallback.
  const frame = await readPixels(page, await shoot(canvas), probe);
  expect(frame.colors).toBeGreaterThan(1);
  expect(frame.red).toBe(0);

  // While animating, the frames change.
  const first = await shoot(canvas);
  await expect.poll(async () => (await shoot(canvas)).equals(first), { timeout: 5000 }).toBe(false);

  // Switch the animation off. The canvas idles, so frames stop changing and stay equal.
  await page.getByLabel('animate').uncheck();
  const still = await settle(canvas);
  await page.waitForTimeout(300);
  expect((await shoot(canvas)).equals(still)).toBe(true);

  // Hover the Box, and let the render settle.
  await page.mouse.move(box.x, box.y);
  const hovered = await settle(canvas);
  const before = await readPixels(page, hovered, probe);
  const [r, g, b] = before.point;
  expect(
    r > 100 && r >= g && r >= b && r - Math.min(g, b) > 50,
    `the pixel at the Box center (${Math.round(box.x)}, ${Math.round(box.y)}) is not orange or pink: rgb(${r}, ${g}, ${b})`,
  ).toBe(true);
  expect(before.warm).toBeGreaterThan(1000);

  // A click scales the Box to 1.5, so its area grows by about 2.25.
  await page.mouse.click(box.x, box.y);
  await expect
    .poll(async () => (await readPixels(page, await shoot(canvas), probe)).warm / before.warm, {
      timeout: 5000,
      message: 'the Box did not grow',
    })
    .toBeGreaterThan(1.8);
  const grown = await readPixels(page, await settle(canvas), probe);
  expect(grown.warm / before.warm).toBeLessThan(3);

  // A second click scales it back.
  await page.mouse.click(box.x, box.y);
  await expect
    .poll(async () => (await readPixels(page, await shoot(canvas), probe)).warm / grown.warm, {
      timeout: 5000,
      message: 'the Box did not shrink',
    })
    .toBeLessThan(0.55);
  const shrunk = await readPixels(page, await settle(canvas), probe);
  expect(shrunk.warm / before.warm).toBeGreaterThan(0.8);
  expect(shrunk.warm / before.warm).toBeLessThan(1.25);

  expect(problems).toEqual([]);
});
