---
title: Textures
description: Load textures with the right color space, singly, in a list or as a material record.
type: guide
requires: [loading-assets.md]
---

`useTexture(input, options?)` from `trisolid/extras/texture` loads with `TextureLoader` and sets the color space. A URL or an `Asset` returns one texture, and a list returns a list. A record returns a record with the same keys.

## Spread a record onto a material

1. Pass a record of URLs. The keys are material property names.
2. Spread the accessor's result onto the material:

   ```tsx
   import { Mesh, MeshStandardMaterial, PlaneGeometry } from 'trisolid';
   import { useTexture } from 'trisolid/extras/texture';

   function Floor() {
     const textures = useTexture({ map: '/floor.jpg', normalMap: '/floor-normal.jpg' });
     return (
       <Mesh rotation={[-Math.PI / 2, 0, 0]}>
         <PlaneGeometry args={[10, 10]} />
         <MeshStandardMaterial {...textures()} />
       </Mesh>
     );
   }
   ```

3. Wrap the component in `<Loading>` to show a fallback while the files load.

## Color space

- **Single texture or list**: `options.colorSpace`, default `SRGBColorSpace`.
- **Record**: `map`, `emissiveMap`, `specularColorMap` and `sheenColorMap` are sRGB. Every other key is linear.

`useTexture.preload` and `useTexture.clear` take a URL, a list or a record.

## Limits

- `useTexture.preload` warms only the default color space, or the per-key one for a record.
- The color space is set on the cached texture. If your code edits the texture later, every reader of that URL sees the change.

## Related

- [Loading assets](loading-assets.md) covers the cache and `Loading`.
- [Extras reference](api-extras.md) lists the signatures.
