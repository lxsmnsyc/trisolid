# Adversarial review (fresh context, 2026-12-07)

All eight findings were accepted.

1. Behavior edges could not pass on throwing stubs. Fix: `canvas-loop` and `object3d-binding` were merged into `core-runtime` (L), and the edges into `events`, `create-component`, `primitives-catalog` and `instances` became hard.
2. The `ThreeProps` type leaked `children`, `parent`, read-only and `is*` keys, and `scale={2}` failed. Fix: `WritableProps` now filters reserved, read-only and `is*` keys, `Object3DProps` keys are omitted, the imports were added, and type tests were added to the contract.
3. Stub ownership was unclear. Fix: the `core-contract` brief lists the module layout and the owner of each module. The `*.stub.ts` naming was dropped.
4. Nobody owned `package.json` or the lockfile. Fix: `core-contract` adds fast-check, `example-basic` owns the lockfile for Playwright, and `extras-contract` owns `package.json` and the tsdown config. No changesets before the first publish.
5. The internal seams had no contract. Fix: core-api now has an Internal interface (`ThreeContext`, `ThreeInternalsContext.setDefaultCamera`, `connectEvents`), and `onPointerMissed` is on `CanvasProps`.
6. `Instance` events had no route. Fix: `Instances` routes by `instanceId` on top of `useEvents` (primitives-api Behavior), and `instances` now depends on `events-api`.
7. The extras subpaths could duplicate the context. Fix: extras import core relatively, with a shared-context test in `extras-contract`.
8. Loose details. Fix: the effect kind is decided by the spike, `ParentContext` is `Context<Object3D>` with no default, the `applyProp` rules are in the interface, the "Used by" lines are fixed, Design reasons were added, `RectAreaLight` was dropped, and `useLoader` uses `Object.assign` instead of a namespace.
