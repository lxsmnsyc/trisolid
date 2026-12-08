---
title: Vite plugin
description: The trisolid/vite plugin, its options and the ?three import types.
type: reference
---

Exported from `trisolid/vite`. The types for `?three` imports come from `trisolid/vite-env`.

## `trisolid`

```ts nocheck
export default function trisolid(options?: TrisolidViteOptions): Plugin;

interface TrisolidViteOptions {
  query?: string;
  loaders?: Record<string, LoaderEntry>;
}
```

| Option    | Type                                             | Default   | What it does                                                       |
| --------- | ------------------------------------------------ | --------- | ------------------------------------------------------------------ |
| `query`   | `string`                                         | `'three'` | The import query that turns a file into an `Asset`.                |
| `loaders` | `Record<string, { from: string; name: string }>` |           | Adds an extension or replaces a default one. Keys include the dot. |

```ts
import solid from '@solidjs/vite-plugin';
import trisolid from 'trisolid/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [solid(), trisolid({ query: 'asset' })],
});
```

## Errors

- `trisolid/vite: no loader for <ext>`: the import has an extension that is not in the loader table or the `loaders` option. The build fails.

## Related

- [The Vite plugin](vite-plugin.md) is the guide, with the default loader table.
