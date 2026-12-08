import { createStore } from 'solid-js';

/** The default look of the blocks and their light. The `?tune` panel edits these live. */
export const DEFAULT_LOOK = {
  /** Front and back of each piece, like the faces of the logo. */
  faceColor: '#ffffff',
  /** The walls of each piece, like the sides of the logo. */
  sideColor: '#1ed2bd',
  roughness: 0.3,
  clearcoat: 1,
  clearcoatRoughness: 0.1,
  envIntensity: 0.55,
  keyIntensity: 2.5,
  keyAngle: -39,
  shadowOpacity: 0.35,
  exposure: 1,
};

export type Look = typeof DEFAULT_LOOK;

export const [look, setLook] = createStore<Look>({ ...DEFAULT_LOOK });
