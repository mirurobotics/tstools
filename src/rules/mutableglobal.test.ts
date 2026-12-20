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

function error(kind: string, name: string): { message: string } {
  return {
    message: `\`${kind}\` \`${name}\` is a global variable; use a const or a function instead`,
  };
}

ruleTester.run("mutableglobal", mutableglobal, {
  valid: [
    "const LIMIT = 1;",
    "export const cache = new Map<string, number>();",
    "function run() { let count = 0; var total = 0; }",
    "const run = () => { let count = 0; };",
    "class Counter { run() { let count = 0; } }",
    "if (ready) { let local = 1; }",
    "for (let i = 0; i < 3; i++) {}",
    "for (const item of items) {}",
    "declare let injected: number;",
    "declare global { var injected: string; }",
    "declare namespace Ambient { let value: number; }",
  ],
  invalid: [
    { code: "let counter = 0;", errors: [error("let", "counter")] },
    { code: "var total = 0;", errors: [error("var", "total")] },
    { code: "export let shared = 1;", errors: [error("let", "shared")] },
    { code: "let pending;", errors: [error("let", "pending")] },
    {
      code: "let first = 1, second = 2;",
      errors: [error("let", "first"), error("let", "second")],
    },
    {
      code: "let { x, y: [z] } = point;",
      errors: [error("let", "x"), error("let", "z")],
    },
    {
      code: "if (ready) { var hoisted = 1; }",
      errors: [error("var", "hoisted")],
    },
    {
      code: "for (var i = 0; i < 3; i++) {}",
      errors: [error("var", "i")],
    },
    {
      code: "namespace Store { export let items = 0; }",
      errors: [error("let", "items")],
    },
    {
      code: "var total = 0;",
      languageOptions: { sourceType: "script" },
      errors: [error("var", "total")],
    },
  ],
});
