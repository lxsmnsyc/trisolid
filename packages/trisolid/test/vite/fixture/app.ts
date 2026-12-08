/* oxlint-disable no-console, typescript/triple-slash-reference */
/// <reference types="vite/client" />
import robot from './robot.glb?three';

console.log(robot);

// An HMR boundary above the asset, as solid-refresh makes for a component.
if (import.meta.hot) {
  import.meta.hot.accept();
}
