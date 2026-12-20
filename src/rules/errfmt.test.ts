import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { errfmt } from "./errfmt.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

ruleTester.run("errfmt", errfmt, {
  valid: [
    'new Error("could not run")',
    "new Error()",
    'logError("Bad.")',
    'expect(run).toThrowError("Bad.")',
    'new ErrorBoundary("Bad.")',
    'errors["ParseError"]("Bad.")',
    '(getError())("Bad.")',
    'class Job { #MakeError() {} run() { this.#MakeError("Bad."); } }',
    "new Error(message)",
    "new Error(42)",
    "new Error(`${path} is missing`)",
    'new Error("HTTP request failed")',
    'new Error("JSON: unexpected end")',
    'new Error("IPv4 address missing")',
    'new Error("IDs must be unique")',
    'new Error("UTF-8 decode failed")',
    'new Error("X509 certificate invalid")',
    'new Error("EOF")',
    'new Error("")',
    'new Error("could not run...more")',
    'class RunError extends Error { constructor() { super("could not run"); } }',
    'class Job extends Base { constructor() { super("Bad."); } }',
    "class RunError extends Error { constructor(message) { super(message); } }",
  ],
  invalid: [
    {
      code: 'new Error("Could not run")',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'Error("Could not run")',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'errors.ParseError("Could not run")',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: "new Error(`Could not read ${path}`)",
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'new Error("A run failed")',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'new Error("Failed")',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'new Error("I/O failed")',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'new Error("could not run.")',
      errors: [{ messageId: "trailingPunctuation" }],
    },
    {
      code: 'new Error("could not run!")',
      errors: [{ messageId: "trailingPunctuation" }],
    },
    {
      code: 'new Error("could not run.\\n")',
      errors: [{ messageId: "trailingPunctuation" }],
    },
    {
      code: "new Error(`could not read ${path}.`)",
      errors: [{ messageId: "trailingPunctuation" }],
    },
    {
      code: 'class RunError extends Error { constructor() { super("Could not run"); } }',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'const RunError = class extends errors.ParseError { constructor() { super("could not run."); } }',
      errors: [{ messageId: "trailingPunctuation" }],
    },
    {
      code: 'class Job extends Base { constructor() { super(); class RunError extends Error { constructor() { super("Could not run"); } } } }',
      errors: [{ messageId: "capitalized" }],
    },
    {
      code: 'new Error("Could not run. ")',
      errors: [
        { messageId: "capitalized" },
        { messageId: "trailingPunctuation" },
      ],
    },
  ],
});
