import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { mutableglobal } from "./mutableglobal.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function error(name: string): { message: string } {
  return {
    message: `\`let\` \`${name}\` is a global variable; use a const or a function instead`,
  };
}

ruleTester.run("mutableglobal", mutableglobal, {
  valid: [
    "const LIMIT = 1;",
    "export const cache = new Map<string, number>();",
    "function run() { let count = 0; }",
    "const run = () => { let count = 0; };",
    "class Counter { run() { let count = 0; } }",
    "if (ready) { let local = 1; }",
    "for (let i = 0; i < 3; i++) {}",
    "declare let injected: number;",
    "declare global { let injected: string; }",
    "declare namespace Ambient { let value: number; }",
    { code: "export let counter: number;", filename: "types.d.ts" },
    { code: "export let counter: number;", filename: "types.d.mts" },
    { code: "export let counter: number;", filename: "types.d.cts" },
    "namespace Store { function count() { let total = 0; } }",
  ],
  invalid: [
    { code: "let counter = 0;", errors: [error("counter")] },
    { code: "export let shared = 1;", errors: [error("shared")] },
    { code: "let pending;", errors: [error("pending")] },
    {
      code: "let loaded = 0;",
      filename: "load.ts",
      errors: [error("loaded")],
    },
    {
      code: "let first = 1, second = 2;",
      errors: [
        { ...error("first"), line: 1, column: 5 },
        { ...error("second"), line: 1, column: 16 },
      ],
    },
    {
      code: "let { x, y: [z] } = point;",
      errors: [
        { ...error("x"), line: 1, column: 7 },
        { ...error("z"), line: 1, column: 14 },
      ],
    },
    {
      code: "let Mode = 0;\ntype Mode = number;",
      errors: [{ ...error("Mode"), line: 1, column: 5 }],
    },
    {
      code: "type Mode = number;\nlet Mode = 0;",
      errors: [{ ...error("Mode"), line: 2, column: 5 }],
    },
    {
      code: "namespace Store { export let items = 0; }",
      errors: [error("items")],
    },
    {
      code: "let total = 0;",
      languageOptions: { sourceType: "script" },
      errors: [error("total")],
    },
    {
      code: "let total = 0;",
      languageOptions: { sourceType: "commonjs" },
      errors: [error("total")],
    },
  ],
});
