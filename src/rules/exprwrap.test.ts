import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { exprwrap } from "./exprwrap.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

function wrapped(line: number, column: number): RuleTester.TestCaseError {
  return { messageId: "wrapped", line, column };
}

ruleTester.run("exprwrap", exprwrap, {
  valid: [
    "const skip = a || b || c;",
    "const ok = (a && b) || (c && d);",
    source("const message =", '  "hello " +', "  name +", '  " and welcome";'),
    source("const message =", "  `${a}-` +", "  name +", "  suffix;"),
    source("const total =", "  a +", "  (b +", '    "!");'),
    source(
      "const done =",
      "  items.length > 0 &&",
      "  items.every((item) => {",
      "    return item.done;",
      "  });",
    ),
    source(
      "if (",
      "  run(() => {",
      "    go();",
      "  }) &&",
      "  ready",
      ") {",
      "}",
    ),
    source("const ok = call(", "  first,", "  second,", ") || fallback;"),
    source("const options = enabled && {", "  a: 1,", "};"),
    source(
      "const ids = items",
      "  .filter((x) => x.ok)",
      "  .map((x) => x.id);",
    ),
    {
      code: source(
        "const view = (",
        "  <div>",
        "    {ok && (",
        "      <span>hi</span>",
        "    )}",
        "  </div>",
        ");",
      ),
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    source("const ok =", "  a ===", "  `x", "y`;"),
    source(
      "const ok =",
      "  ready &&",
      "  run(() => {",
      "    // ignore",
      "  });",
    ),
    source(
      "const message =",
      '  "remaining: " +',
      "  (limit - used) +",
      '  " items";',
    ),
    source("const message =", '  ("prefix" as const) +', "  value;"),
    source(
      "const total =",
      "  base +",
      "  offset -",
      "  items.reduce((sum, item) => {",
      "    return sum + item.size;",
      "  }, 0);",
    ),
  ],
  invalid: [
    {
      code: source("const skip =", "  a ||", "  b;"),
      errors: [wrapped(2, 5)],
    },
    {
      code: source("if (", "  a &&", "  b", ") {", "}"),
      errors: [wrapped(2, 5)],
    },
    {
      code: source(
        "function f() {",
        "  return (",
        "    a ||",
        "    b ||",
        "    c",
        "  );",
        "}",
      ),
      errors: [wrapped(3, 7), wrapped(4, 7)],
    },
    {
      code: source(
        "if (",
        "  isReady(first) &&",
        "  check(",
        "    one,",
        "    two,",
        "  )",
        ") {",
        "}",
      ),
      errors: [wrapped(2, 18)],
    },
    {
      code: source("const ok =", "  a ===", "  `x`;"),
      errors: [wrapped(2, 5)],
    },
    {
      code: source(
        "const done =",
        "  items.length > 0 &&",
        "  items.every((item) => item.done);",
      ),
      errors: [wrapped(2, 20)],
    },
    {
      code: source(
        "const view = (",
        "  <div>",
        "    {ready &&",
        "      ok && <span>hi</span>}",
        "  </div>",
        ");",
      ),
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      errors: [wrapped(3, 12)],
    },
    {
      code: source("const big =", "  (value as number) >", "  limit;"),
      errors: [wrapped(2, 21)],
    },
    {
      code: source("const is =", "  error instanceof", "  TypeError;"),
      errors: [wrapped(2, 9)],
    },
    {
      code: source("const skip = a", "  || b;"),
      errors: [wrapped(2, 3)],
    },
    {
      code: source("const total =", "  a +", "  b;"),
      errors: [wrapped(2, 5)],
    },
    {
      code: source("const value =", "  a ??", "  b;"),
      errors: [wrapped(2, 5)],
    },
    {
      code: source("const has =", "  key in", "  record;"),
      errors: [wrapped(2, 7)],
    },
    {
      code: source("const ok =", "  (a && b) ||", "  c;"),
      errors: [wrapped(2, 12)],
    },
    {
      code: source("const ok =", "  (a &&", "    b) || c;"),
      errors: [wrapped(2, 6)],
    },
    {
      code: source('const message = "x" + check(a ||', "  b);"),
      errors: [wrapped(1, 31)],
    },
    {
      code: source("run(() => {", "  return a ||", "    b;", "});"),
      errors: [wrapped(2, 12)],
    },
  ],
});
