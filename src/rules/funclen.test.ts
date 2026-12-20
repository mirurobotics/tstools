import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { funclen } from "./funclen.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

function statements(count: number): string {
  return source(...Array.from({ length: count }, (_, i) => `  call(${i});`));
}

function properties(count: number): string {
  return source(...Array.from({ length: count }, (_, i) => `    k${i}: ${i},`));
}

ruleTester.run("funclen", funclen, {
  valid: [
    source("function short() {", statements(30), "}"),
    source("function spaced() {", statements(30), "", "  // note", "}"),
    source("const make = () => ({", properties(40), "});"),
    source(
      "function config() {",
      "  return {",
      properties(40),
      "    nested: {",
      properties(5),
      "    },",
      "  };",
      "}",
    ),
    source('describe("suite", () => {', statements(31), "});"),
    source('describe.skip("suite", function () {', statements(31), "});"),
    source('describe.each([1])("suite %i", () => {', statements(31), "});"),
    source('describe.skipIf(true)("suite", () => {', statements(31), "});"),
  ],
  invalid: [
    {
      code: source("function long() {", statements(31), "}"),
      errors: [{ message: "function `long` is 31 lines (limit 30)" }],
    },
    {
      code: source("const long = () => {", statements(31), "};"),
      errors: [{ message: "function `long` is 31 lines (limit 30)" }],
    },
    {
      code: source("class Service {", "  run() {", statements(31), "  }", "}"),
      errors: [{ message: "function `run` is 31 lines (limit 30)" }],
    },
    {
      code: source("call(function () {", statements(31), "});"),
      errors: [{ message: "function is 31 lines (limit 30)" }],
    },
    {
      code: source(
        "function typed(value: number): number {",
        statements(30),
        "  return value;",
        "}",
      ),
      errors: [{ message: "function `typed` is 31 lines (limit 30)" }],
    },
    {
      code: source(
        "function wrapped() {",
        statements(29),
        "  call({",
        "    a: 1,",
        "  }, value);",
        "}",
      ),
      errors: [{ message: "function `wrapped` is 31 lines (limit 30)" }],
    },
    {
      code: source(
        "function handlers() {",
        "  return {",
        "    onClick() {",
        "      call();",
        "    },",
        properties(30),
        "  };",
        "}",
      ),
      errors: [{ message: "function `handlers` is 35 lines (limit 30)" }],
    },
    {
      code: source(
        "function outer() {",
        "  const inner = () => {",
        statements(31),
        "  };",
        "}",
      ),
      errors: [
        { message: "function `outer` is 33 lines (limit 30)" },
        { message: "function `inner` is 31 lines (limit 30)" },
      ],
    },
  ],
});
