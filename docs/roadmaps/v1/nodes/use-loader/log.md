# Log: use-loader

- Work did not exist: all four files were stubs.
- Chose `createMemo(async ...)` over a sync memo returning a promise, because the lint rule `promise-function-async` asks for it and Solid tracks the synchronous reads.
- First test run failed on `Errored`: the fallback gets an accessor for the error.
- Lint needed file-level `no-unsafe-*` disables in the two source files.
