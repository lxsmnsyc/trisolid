import { afterEach, expect, it } from 'vitest';
import { cleanup, click, renderCanvas } from 'trisolid/testing';
import { Box } from '../src/Box';

afterEach(cleanup);

it('grows on click', () => {
  const view = renderCanvas(() => <Box name="box" />);
  view.advance();
  click(view, [0, 0, 0]);
  const box = view.scene.getObjectByName('box');
  expect(box?.scale.x).toBe(1.5);
});
