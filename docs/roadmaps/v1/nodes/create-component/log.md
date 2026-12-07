# Log: create-component

- Memo per instance. It reads `props.args` and `props.attach` tracked, then builds the instance, calls `setAttach`, `bindProps` and `syncInstanceChildren` untracked. Effects and the child sync belong to the memo's owner, so a rebuild disposes them. A test checks the replaced instance stops receiving prop updates.
- Disposal is a `createEffect` on the memo whose apply returns the cleanup. User effects run after the parent's render effect, so the old resource is disposed after the swap. A test checks the slot already holds the new geometry when the old one is disposed.
- Prop over child: `syncInstanceChildren` passes `syncChildren` a flattened accessor that drops attached values whose string attach equals a prop key that is not `undefined`. The read tracks the prop. Clearing the prop attaches the child again.
- `attach` is read in the memo, so a change rebuilds the instance. The parent only re-attaches a child it has not seen, so a rebuild is the only way to move it.
- `Reflect.construct` builds the instance (the class type is abstract, and oxlint rejects the casts).
- Contract defect: `ThreeProps` dropped `name`, `visible` and `userData` on materials and geometries. Change request written, accepted in v5.
- `pnpm lint` fails with "JSON parse failed" because a hook rewrites it to `rtk lint`. `rtk proxy pnpm lint` works. `format:check` was failing on the first commit (change-request file), fixed in the review round.
- Review round: slot rule limited to geometry and material, `live` set plus `onCleanup` for disposal before the first flush (leak confirmed by test), disposal and Loading tests, v5 type tests.
- Mutations: no `dropShadowed` (2 tests fail), disposal effect off (2), `dispose={false}` ignored (1). All restored.
