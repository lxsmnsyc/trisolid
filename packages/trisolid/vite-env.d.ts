// A global module declaration cannot use top-level imports, so the types are inline `import()` types.
// A custom `loaders` entry in the plugin options needs its own declaration. For `.ktx2`, add to
// your own `src/vite-env.d.ts`:
//   declare module '*.ktx2?three' {
//     const asset: import('trisolid').Asset<import('three').CompressedTexture>;
//     export default asset;
//   }
/* oxlint-disable typescript/consistent-type-imports */
declare module '*.glb?three' {
  const asset: import('trisolid').Asset<import('three/addons/loaders/GLTFLoader.js').GLTF>;
  export default asset;
}
declare module '*.gltf?three' {
  const asset: import('trisolid').Asset<import('three/addons/loaders/GLTFLoader.js').GLTF>;
  export default asset;
}
declare module '*.png?three' {
  const asset: import('trisolid').Asset<import('three').Texture>;
  export default asset;
}
declare module '*.jpg?three' {
  const asset: import('trisolid').Asset<import('three').Texture>;
  export default asset;
}
declare module '*.jpeg?three' {
  const asset: import('trisolid').Asset<import('three').Texture>;
  export default asset;
}
declare module '*.webp?three' {
  const asset: import('trisolid').Asset<import('three').Texture>;
  export default asset;
}
declare module '*.hdr?three' {
  const asset: import('trisolid').Asset<import('three').DataTexture>;
  export default asset;
}
declare module '*.exr?three' {
  const asset: import('trisolid').Asset<import('three').DataTexture>;
  export default asset;
}
declare module '*.obj?three' {
  const asset: import('trisolid').Asset<import('three').Group>;
  export default asset;
}
declare module '*.fbx?three' {
  const asset: import('trisolid').Asset<import('three').Group>;
  export default asset;
}
