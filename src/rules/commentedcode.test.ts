import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { commentedcode } from "./commentedcode.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

function code(line: number, column = 1): RuleTester.TestCaseError {
  return { messageId: "commentedCode", line, column };
}

ruleTester.run("commentedcode", commentedcode, {
  valid: [
    "// Returns the job id.",
    source("// Returns", "// nothing"),
    "// Note: retries",
    "// Warning: deprecated;",
    "// Note: ;",
    source("// done", "// start();"),
    "// See https://example.com/docs",
    "// eslint-disable-next-line no-console",
    "/* eslint-disable no-console */",
    "// start()",
    "// end;",
    '// "use strict";',
    "// ;",
    "/** Runs the job. */",
    "/* */",
    "// Allow `a`; declarations",
    source("// Note:", "// retries"),
    "// Returns: { id, name }",
    "// Example: { retries: 3 }",
    "// {}",
    'const note = "start();";',
    { code: "// const el = <Widget />;", filename: "widget.ts" },
  ],
  invalid: [
    {
      code: "// start();",
      errors: [{ ...code(1), endLine: 1, endColumn: 12 }],
    },
    {
      code: source("// if (ready) {", "//   start();", "// }"),
      errors: [{ ...code(1), endLine: 3, endColumn: 5 }],
    },
    {
      code: "/* const retries = 3; */",
      errors: [code(1)],
    },
    {
      code: "start(); // stop();",
      errors: [code(1, 10)],
    },
    {
      code: "//// legacy();",
      errors: [code(1)],
    },
    {
      code: "// class Job {};",
      errors: [code(1)],
    },
    {
      code: source("// function stop() {", "//   cleanup();", "// };"),
      errors: [{ ...code(1), endLine: 3 }],
    },
    {
      code: "// { legacy(); }",
      errors: [code(1)],
    },
    {
      code: "// Old: legacy();",
      errors: [code(1)],
    },
    {
      code: '// import { run } from "./job.js";',
      errors: [code(1)],
    },
    {
      code: "// type Id = string;",
      errors: [code(1)],
    },
    {
      code: "// const el = <Widget />;",
      filename: "widget.tsx",
      errors: [code(1)],
    },
    {
      code: "// return result;",
      errors: [code(1)],
    },
    {
      code: source("// stop();", "start();", "// stop();"),
      errors: [code(1), code(3)],
    },
  ],
});
