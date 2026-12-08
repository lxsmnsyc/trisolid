---
title: Environment
description: Light a scene with an HDR or cube map using Environment.
type: guide
requires: [loading-assets.md]
---

`<Environment>` from `trisolid/extras/environment` sets `scene.environment` for image-based light, and `scene.background` when `background` is set. It renders nothing, and waits under `<Loading>`.

## Add an environment

1. Pass `files`: an `.hdr`, an `.exr`, a list of six image URLs for a cube map, or an `Asset` of an `.hdr` or `.exr`.
2. Set `background`, `blur` and `intensity` as needed. `intensity` sets both `environmentIntensity` and `backgroundIntensity`.
3. Wrap it in `<Loading>`. Inside `Canvas`, the fallback must be a three object, because children attach to the scene:

   ```tsx
   import { Loading } from 'solid-js';
   import { Canvas, Group } from 'trisolid';
   import { Environment } from 'trisolid/extras/environment';

   <Canvas>
     <Loading fallback={<Group name="wait" />}>
       <Environment files="/studio.hdr" background blur={0.2} intensity={0.8} />
     </Loading>
   </Canvas>;
   ```

## Limits

- Several `Environment` components on one scene form a stack. The last one mounted wins. When any one unmounts, the next one down applies, or the values from before the first.
- The texture is disposed, and dropped from the loader cache, when the last `Environment` using it unmounts or switches `files`. If you read the same file with `useLoader` elsewhere, you hold a disposed texture, and the next read loads it again.
- A cube list takes URLs only, not `Asset`s.
- No presets, because they need a CDN.

## Related

- [Loading assets](loading-assets.md) covers `Loading`.
- [Extras reference](api-extras.md) lists the props.
