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
const JSX = { parserOptions: { ecmaFeatures: { jsx: true } } };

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
      languageOptions: JSX,
    },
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
