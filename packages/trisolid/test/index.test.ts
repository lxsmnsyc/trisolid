import { expect, it } from 'vitest';
import { VERSION } from '../src/index';

it('exports the version', () => {
  expect(VERSION).toBe('0.0.0-stage');
});
