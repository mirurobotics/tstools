# tstools

Lint and coverage tools for Miru's JavaScript and TypeScript repos.

## Coverage

`tstools covgate` fails when a folder's line coverage is under its minimum. It reads `coverage/lcov.info`, so run the tests with an lcov reporter first. `tstools.json` holds the settings:

```json
{
  "min_coverage": 80,
  "coverage_exempt": { "src/generated": "generated code" },
  "coverage_below_min": ["src/legacy"]
}
```

- `min_coverage` applies to every folder and can't be under 80.
- A `.covgate` file in a folder holds that folder's own percentage. It may sit up to 0.5 points under the real coverage.
- `coverage_exempt` is for folders that can't be tested, with the reason.
- `coverage_below_min` lists folders whose `.covgate` may be under `min_coverage`. Set `COVERAGE_BASE` to a commit to stop their scores from dropping below it.

`tstools covratchet` raises `.covgate` files to the current coverage.
