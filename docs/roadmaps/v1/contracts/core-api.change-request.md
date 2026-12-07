# Change request: core-api v2 to v3

- From node: core-contract
- Status: accepted

## Problem

Three items. Item 1 is internal and has a local adaptation. Items 2 and 3 are public and are in source unchanged.

1. **`CanvasTestContext` cannot be read as `undefined`.** The internal interface types it `Context<CanvasTestHooks | undefined>`, so a `Canvas` outside `trisolid/testing` would read `undefined`. In Solid 2.0.5, `useContext` throws `ContextNotFoundError` whenever the value is `undefined`. `getContext` in `@solidjs/signals/dist/prod/core/context.js` falls back to `defaultValue` and throws when that is `undefined` too. `createContext(undefined)` is the no-default form. So every `Canvas` outside a test would throw.
2. **`ThreeState.clock: Clock` uses a deprecated class.** `Clock` is deprecated since three r183. `three` 0.187 `src/core/Clock.js` calls `warn('Clock: This module has been deprecated. Please use THREE.Timer instead.')` in its constructor, so every `Canvas` would log a warning. `pnpm lint` reports `typescript(no-deprecated)` on the field. `Timer` is exported from `three` core in 0.187 (`@types/three` `src/Three.Core.d.ts`).
3. **`applyProp` has no rule for a single value on a target with `.set()`.** The rules cover arrays, numbers and same-class instances. `applyProp(material, 'color', 'orange')` falls to "Otherwise: assignment" and replaces the `Color` with a string. This is the runtime side of `contracts/primitives-api.change-request.md`.

## Proposed change

1. Internal interface, `src/core/context.ts`:

   ```ts
   /** `null` outside `trisolid/testing`. */
   export const CanvasTestContext: Context<CanvasTestHooks | null>; // createContext<CanvasTestHooks | null>(null)
   ```

2. `ThreeState`, `src/core/types.ts`: replace `readonly clock: Clock` with `readonly timer: Timer`, or keep the name `clock` with type `Timer`. Both need the orchestrator's choice. `testing-api` says "`state.clock` advances by the same total", so that line changes with it. The peer range `three >=0.170.0` must cover the release where `Timer` moved into core. This node did not check which release that was.
3. `applyProp` doc block, after the `.setScalar` rule:

   ```ts
   /**
    * Target property has `.set()` and value is neither an array, a number nor an instance of
    * the same class: `.set(value)` (`color="orange"`).
    */
   ```

## Affected nodes

- `core-runtime`: reads `CanvasTestContext`, creates the clock, implements `applyProp`.
- `testing`: provides `CanvasTestContext`, and its `advance` behavior names `state.clock`.
- `create-component`: relies on `applyProp` for color props.

## Workaround in place

- Item 1: `src/core/context.ts` declares `CanvasTestContext: Context<CanvasTestHooks | null>`, created with `createContext<CanvasTestHooks | null>(null)`. It is internal, so no exported type changes. `test/helpers/render-canvas.tsx` provides it.
- Item 2: `ThreeState.clock: Clock` is in source as the contract says, with `// oxlint-disable-next-line typescript/no-deprecated`.
- Item 3: the `applyProp` doc block is the contract's text unchanged.

## Decision

Accepted 2026-12-07; three peer set to >=0.187.0.
