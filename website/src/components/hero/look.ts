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
  /** Roughness of the caps alone, so the white faces can be duller than the walls. */
  faceRoughness: 0.3,
  keyIntensity: 2.5,
  /** Direction of the key light around the pit, in degrees. 0 is from the camera, 180 from behind the pile. */
  keyAngle: 180,
  /** Height of the key light above the floor, in degrees. Lower lights graze the blocks. */
  keyElevation: 35,
  shadowOpacity: 0.35,
  /** Blur radius of the shadows. Higher is softer, like a large, diffuse light. */
  shadowSoftness: 6,
  exposure: 1,
  /** The lens: 0 off, 1 macro depth of field (bokeh), 2 tilt-shift. */
  lens: 1,
  /** Macro: distance from the camera to the sharp plane, in world units. */
  focus: 11.5,
  /** Macro: aperture size. Larger blurs more outside the sharp plane. */
  aperture: 0.0015,
  /** Macro and tilt-shift: the largest blur. */
  maxBlur: 0.01,
  /** Tilt-shift: height of the sharp band, from 0 (bottom) to 1 (top). */
  tiltFocus: 0.35,
};

export type Look = typeof DEFAULT_LOOK;

export const [look, setLook] = createStore<Look>({ ...DEFAULT_LOOK });
