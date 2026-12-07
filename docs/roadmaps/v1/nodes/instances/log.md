# Log: instances

- `create-component` outcome says to reuse `syncInstanceChildren`. It resolves `props.children` itself, so `Instances` passes it a props object whose `children` is the memo of non-`Instance` values. Resolving twice would build each `Instance` twice.
- `bindProps` always calls `useEvents` for an `Object3D`. `Instance` avoids it with its own effects. `Instances` uses it once, with routers merged over its props.
- Matrix writes happen in render effects on change. No `useFrame`.
- No contract change needed.
