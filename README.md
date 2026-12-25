# tstools

Lint and coverage tools for Miru's JavaScript and TypeScript repos.

## Coverage

`tstools covgate` fails when a folder's line coverage is under its minimum. It reads `coverage/lcov.info`, so run the tests with an lcov reporter first.

- The minimum is 80%. A repo can raise it for every folder with `min_coverage` in `tstools.json`.
- A `.covgate` file raises it for one folder. It may sit up to 0.5 points under the real coverage. In a folder with Go, Python or Rust code and no JavaScript or TypeScript, it belongs to that language's tool.
- Test files, `vitest.config.*`, the root's `vite.config.*` (Vitest never measures it) and files that start with `// Code generated ... DO NOT EDIT.` don't count. A folder with nothing to cover passes.

`tstools covratchet` raises `.covgate` files to the current coverage, and adds one to each folder above the minimum.
