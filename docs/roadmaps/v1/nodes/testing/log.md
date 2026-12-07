# Log: testing

- Moved the helper code from `test/helpers` into `src/testing`. Helpers now extend it.
- Public fake renderer calls `scene.updateMatrixWorld()` in `render`, so pointer tests see fresh matrices.
- Wrote 11 contract tests. Lint flagged 4 style errors, fixed. Three mutations were caught.
- No contract change request needed.
