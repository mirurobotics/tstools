import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { funccomment } from "./funccomment.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

ruleTester.run("funccomment", funccomment, {
  valid: [
    source("// Runs the job.", "function run() {", "  call();", "}"),
    source("class Job {", "  // Retries left.", "  retries = 3;", "}"),
    source("const config = {", "  // Seconds.", "  timeout: 5,", "};"),
    source("const run = () =>", "  // Start.", "  call();"),
    source("function run(", "  // Job id.", "  id: string,", ") {}"),
    source(
      "function log() {",
      "  // eslint-disable-next-line no-console",
      "  console.log(1);",
      "}",
    ),
    source(
      "function untyped() {",
      "  /* eslint-enable no-console */",
      '  /* eslint no-console: "off" */',
      "  /* global window */",
      "  /* globals document */",
      "  /* exported untyped */",
      "  /* eslint-disable no-console */",
      "  call(0); // eslint-disable-line no-console",
      "  // @ts-expect-error untyped",
      "  call(1);",
      "  /** @ts-expect-error untyped */",
      "  call(2);",
      "  /// @ts-expect-error untyped",
      "  call(3);",
      "}",
    ),
    source(
      'describe("job", () => {',
      "  // Retries.",
      '  it("retries", () => {});',
      "});",
    ),
    source(
      "function registerTests() {",
      '  describe("job", () => {',
      "    // Retries.",
      '    it("retries", () => {});',
      "  });",
      "}",
    ),
    source(
      "function table() {",
      "  // prettier-ignore",
      "  return [1,0,0, 0,1,0];",
      "}",
    ),
    source("function run() {", "  /* v8 ignore next */", "  call();", "}"),
  ],
  invalid: [
    {
      code: source("function run() {", "  // Start.", "  call();", "}"),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source(
        "function run() {",
        "  // First,",
        "  // second,",
        "  // third.",
        "  call();",
        "}",
      ),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source(
        "function run() {",
        "  // Start.",
        "  call();",
        "  // Stop.",
        "  call();",
        "}",
      ),
      errors: [
        { messageId: "inBody", line: 2 },
        { messageId: "inBody", line: 4 },
      ],
    },
    {
      code: source(
        "function run() {",
        "  call(); // Start.",
        "  // Stop.",
        "  call();",
        "}",
      ),
      errors: [
        { messageId: "inBody", line: 2 },
        { messageId: "inBody", line: 3 },
      ],
    },
    {
      code: source(
        "function run() {",
        "  // Start.",
        "  call(); // Stop.",
        "}",
      ),
      errors: [
        { messageId: "inBody", line: 2 },
        { messageId: "inBody", line: 3 },
      ],
    },
    {
      code: source(
        "function run() {",
        "  /* First,",
        "     second. */",
        "  // Third.",
        "  call();",
        "}",
      ),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source(
        "function run() {",
        "  // Start.",
        "  /* Now. */ call();",
        "}",
      ),
      errors: [
        { messageId: "inBody", line: 2 },
        { messageId: "inBody", line: 3 },
      ],
    },
    {
      code: source(
        "function run() {",
        "  // eslint can't see this is narrowed.",
        "  call();",
        "}",
      ),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source(
        "function run() {",
        "  // eslint-disable no-console",
        "  call();",
        "}",
      ),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source("function run() {", "  // global window", "  call();", "}"),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source(
        "function run() {",
        "  // prettier-ignored because it is short.",
        "  call();",
        "}",
      ),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source("const run = () => {", "  /* Start. */", "  call();", "};"),
      errors: [{ messageId: "inBody", line: 2 }],
    },
    {
      code: source(
        "class Job {",
        "  run() {",
        "    // Start.",
        "    call();",
        "  }",
        "}",
      ),
      errors: [{ messageId: "inBody", line: 3 }],
    },
    {
      code: source(
        "function outer() {",
        "  return () => {",
        "    // Start.",
        "    call();",
        "  };",
        "}",
      ),
      errors: [{ messageId: "inBody", line: 3 }],
    },
    {
      code: source(
        'describe.each([1])("job %d", () => {',
        "  // Section.",
        '  it("runs", () => {',
        "    // Start.",
        "    call();",
        "  });",
        "});",
      ),
      errors: [{ messageId: "inBody", line: 4 }],
    },
    {
      code: source(
        "function registerTests() {",
        "  // Setup.",
        '  describe("job", () => {',
        '    it("retries", () => {',
        "      // Start.",
        "      call();",
        "    });",
        "  });",
        "}",
      ),
      errors: [
        { messageId: "inBody", line: 2 },
        { messageId: "inBody", line: 5 },
      ],
    },
    {
      code: source(
        "function View() {",
        "  return (",
        "    <div>",
        "      {/* Header. */}",
        "    </div>",
        "  );",
        "}",
      ),
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      errors: [{ messageId: "inBody", line: 4 }],
    },
  ],
});
