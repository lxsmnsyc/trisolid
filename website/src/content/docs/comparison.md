---
title: Comparison with other libraries
description: How trisolid differs from React Three Fiber, solid-three and raw Three.js, as of 2026-12-08.
type: concept
requires: [how-it-works.md]
---

This page compares trisolid with React Three Fiber, solid-three and raw Three.js. Versions are from npm on 2026-12-08. Facts about other projects can change, so check their repositories.

## At a glance

|                  | trisolid                        | React Three Fiber                       | solid-three                 | Three.js                               |
| ---------------- | ------------------------------- | --------------------------------------- | --------------------------- | -------------------------------------- |
| Framework        | Solid 2.0                       | React                                   | Solid                       | None                                   |
| Renderer         | None. Components return objects | Custom React reconciler                 | Custom renderer             | None                                   |
| Version compared | 0.x, unreleased                 | 9.8.2                                   | 0.2.0, published 2025-08-21 | 0.187.0                                |
| Extras           | Eight, in `trisolid/extras/*`   | `@react-three/drei`, a separate package | Not compared here           | Loaders and controls in `three/addons` |
| Tests            | `trisolid/testing`, no WebGL    | `@react-three/test-renderer`            | Not compared here           | Your own setup                         |
| License          | MIT                             | MIT                                     | MIT                         | MIT                                    |

## React Three Fiber

React Three Fiber (R3F) builds a Three.js scene with a React reconciler. Its names come first in trisolid: `Canvas`, `useThree`, `useFrame`, `invalidate` and `frameloop` are the same words. It is not a port.

- **Where R3F is ahead.** It is released, has users and many add-ons, including drei. trisolid has no release.
- **Components.** R3F uses global JSX tags such as `<mesh>`. trisolid imports components such as `Mesh`.
- **Updates.** A React component runs again on a state change. A trisolid component runs once, and each prop is its own effect.
- **Animation.** R3F animates by mutating a ref in `useFrame`. trisolid binds a prop to `useTime()`.
- **Loading.** R3F uses `useLoader` with `<Suspense>`. trisolid uses `useLoader` with `<Loading>`.

## solid-three

solid-three is a custom renderer for Solid. Version 0.2.0 was last published on 2025-08-21, and its npm package lists `three` and `solid-js` as peers at any version. This page does not test it against Solid 2.0.

- **Where solid-three is ahead.** It is older, so it has had longer to find bugs. Check it for features trisolid lacks.
- **Renderer.** A custom renderer owns the tree and its updates. trisolid uses Solid's own components and effects, so the tools that work on Solid code work on a scene.
- **Dependencies.** trisolid targets Solid 2.0.

## Raw Three.js

Plain Three.js has the full API and no framework.

- **Where raw Three.js is ahead.** It has no layer between you and the library, and its docs cover everything.
- **What trisolid adds.** Reactive props, automatic child sync, disposal of what it creates, pointer events and `Loading` and `Errored` for assets.
- **Escape hatches.** `Primitive`, `createComponent` and `useFrame` keep direct access to objects.

## Moving from React Three Fiber

| React Three Fiber                         | trisolid                                                   |
| ----------------------------------------- | ---------------------------------------------------------- |
| `<mesh>`, `<boxGeometry>` global JSX tags | Imported components: `Mesh`, `BoxGeometry`                 |
| `extend({ OrbitControls })`               | `createComponent(Class)`                                   |
| `useRef` plus `useFrame` to rotate a mesh | `rotation={[time(), 0, 0]}` with `useTime()`               |
| `useFrame`                                | `useFrame`, for work that should not go through reactivity |
| `useThree((state) => state.size)`         | `useThree().size`. Fields are reactive, so no selector     |
| `<primitive object={x} />`                | `<Primitive object={x} />`                                 |
| `useLoader` with `<Suspense>`             | `useLoader` with `<Loading>`, returning an accessor        |
| `<Suspense fallback>`, error boundaries   | `<Loading fallback>`, `<Errored>`                          |
| `ref` on a tag                            | `ref` prop, an object or a callback                        |
| drei `<Instances>`, `<Instance>`          | `Instances`, `Instance`                                    |
| `@react-three/test-renderer`              | `trisolid/testing`                                         |

## What trisolid does not have

- No custom renderer and no WebGPU. It renders with `WebGLRenderer`.
- No `setPointerCapture`, custom raycasters or event sources, `onPointerCancel` or `onLostPointerCapture`.
- No release, so no users and no track record yet.

## Related

- [How trisolid works](how-it-works.md) gives the model behind the table.
- [Primitives and props](primitives-and-props.md) starts with props and children.
- [Testing](testing.md) replaces the React test renderer.
