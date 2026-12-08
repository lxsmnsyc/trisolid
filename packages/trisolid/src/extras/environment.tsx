import type { JSX } from '@solidjs/web';
import type { Texture } from 'three';
import type { Asset } from '../loader/use-loader';
import { throwNotImplemented } from '../not-implemented';

export interface EnvironmentProps {
  /** An `.hdr`, an `.exr`, six cube face image URLs, or an `Asset` of an `.hdr` or `.exr` file. */
  files: string | Asset<Texture> | readonly [string, string, string, string, string, string];
  background?: boolean;
  blur?: number;
  intensity?: number;
}

/**
 * Sets `scene.environment`, and `scene.background` when `background` is set. Renders nothing,
 * and restores both values when unmounted.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Environment(_props: EnvironmentProps): JSX.Element {
  return throwNotImplemented('Environment');
}
