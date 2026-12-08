---
title: Install
description: Add trisolid, three and Solid 2.0 to an app.
type: tutorial
---

> [!NOTE]
> trisolid is version 0.x, so the API can change in a minor release until 1.0.

## Before you start

- A Vite app that uses Solid 2.0 (`solid-js` and `@solidjs/web` 2.0 or later).
- `three` 0.187 or later.
- A browser with WebGL. trisolid is client-only and renders with `WebGLRenderer`.

## Install the packages

```bash
npm install trisolid three
```

Add the Three.js types as a dev dependency:

```bash
npm install -D @types/three
```

trisolid ships untransformed JSX through the `solid` export condition, so your Solid build compiles it with your app.

## Check the Vite config

Any Solid 2.0 Vite setup works. This is the smallest one:

```ts
import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [solid()] });
```

To import 3D files as modules, add the trisolid plugin too. See [the Vite plugin](vite-plugin.md).

## Next steps

- [Build your first scene](first-scene.md).
- [Learn how the tree works](how-it-works.md).
