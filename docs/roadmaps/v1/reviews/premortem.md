# Premortem

It is some weeks from now. trisolid 0.1 shipped late or not at all. Why?

1. **`<Loading>` does not work when children are never inserted into the DOM.** Solid 2.0's async boundaries may rely on the render tree, and the whole design evaluates children without inserting them. Every component and `useLoader` would need rework.
   - Plan change: `spike-scene-tree` tests this first and is gated. `core-contract` has a hard dependency on it.

2. **Effects run after the first frame, so the first render shows objects at the origin.** Split `createEffect` apply phases are queued. If they run after the first `requestAnimationFrame`, every mount flickers.
   - Plan change: the spike records effect timing. `object3d-binding` may need `createRenderEffect`, or the initial values applied synchronously in `create`. The spike outcome decides.

3. **`createComponent` typing is too slow or too loose.** A mapped type over every instance property of every Three class can make `tsc` slow and give poor errors.
   - Plan change: `create-component` acceptance includes `expectTypeOf` tests. If typecheck time grows a lot, the worker writes a change request for a narrower `ThreeProps`.

4. **jsdom tests pass but real WebGL breaks.** The fake renderer hides wrong `setSize`, DPR or disposal calls.
   - Plan change: `example-basic` runs a Playwright smoke test in Chromium with real WebGL, and depends on the real code (hard edges). Accept that it lands at the end of 0.1.

5. **Events disagree with users' R3F expectations** (bubbling order, enter and leave on removal, click threshold), and the design gets rebuilt after people try it.
   - Plan change: `events-api` is public and needs approval before building. `events` is L and on opus, with a model test for hover state. Accept the remaining risk.
