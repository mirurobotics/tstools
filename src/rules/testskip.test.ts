import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { testskip } from "./testskip.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function flagged(code: string, name: string): RuleTester.InvalidTestCase {
  return { code, errors: [skipped(name)] };
}

function skipped(name: string): RuleTester.TestCaseError {
  return { messageId: "skipped", data: { name } };
}

function source(...lines: string[]): string {
  return lines.join("\n");
}

ruleTester.run("testskip", testskip, {
  valid: [
    'it("runs", () => {});',
    'it.only("runs", () => {});',
    'it.concurrent("runs", () => {});',
    'it.todo("runs");',
    'it.each([1])("runs %i", () => {});',
    'import { xit } from "vitest";',
    'import { xit as pending } from "vitest";\npending("runs", () => {});',
    'runner.xit("runs", () => {});',
    "const aliases = { xit: 1, xtest: 2, xdescribe: 3 };",
    'it("runs", (ctx) => ctx.task);',
    'it("runs", (ctx) => ctx["skip"]());',
    'it("runs", (ctx, other) => other.skip());',
    'it("runs", ({ task }) => task);',
    'it("runs", ({ ["skip"]: pass }) => pass());',
    'it("runs", (ctx) => { [1].forEach((ctx) => ctx.skip()); });',
    'describe("suite", (ctx) => ctx.skip());',
    'suite("suite", ({ skip }) => skip());',
    'helper("runs", (ctx) => ctx.skip());',
    'it.each([1])("runs %i", (row) => row.skip());',
    'it.each`a`("runs", (row) => row.skip());',
    'it.for([1])("runs %i", (row, ctx) => ctx.skip());',
    "test.extend({ db: async ({ skip }, use) => use(skip) });",
    'test("runs", { skip: true }, () => {});',
    'it("runs", function () { this.skip(); });',
    'bench.skip("runs", () => {});',
    'tasks.skip("runs");',
    'it["skip"]("runs", () => {});',
    'it("runs", (ctx) => ctx[skip]());',
    'it("runs", ({ [skip]: pass }) => pass());',
    'it[skip]("runs", () => {});',
    "for (const test of cases) { if (test.skip) continue; }",
    "steps.filter((it) => !it.skip);",
    "const xtest = split(data);",
    source(
      "const test = base.extend({});",
      'test("runs", (ctx) => ctx.skip());',
      'test.skip("runs", () => {});',
    ),
    source(
      "function it(name, cb) { cb({ skip() {} }); }",
      'it("works", (ctx) => ctx.skip());',
    ),
  ],
  invalid: [
    {
      code: 'xit("runs", () => {});',
      errors: [
        {
          message:
            "`xit` is not allowed; exclude platform-specific tests in the test runner config instead",
          line: 1,
          column: 1,
          endLine: 1,
          endColumn: 4,
        },
      ],
    },
    flagged('xtest("runs", () => {});', "xtest"),
    flagged('xdescribe("suite", () => {});', "xdescribe"),
    flagged("const pending = xtest;", "xtest"),
    {
      code: source('import { xit } from "vitest";', 'xit("runs", () => {});'),
      errors: [{ ...skipped("xit"), line: 2 }],
    },
    {
      code: 'it("runs", (ctx) => { if (isWindows) ctx.skip(); });',
      errors: [{ ...skipped("ctx.skip"), column: 38 }],
    },
    flagged('test("runs", function (t) { t.skip(); });', "t.skip"),
    flagged('it.concurrent("runs", (ctx) => ctx.skip());', "ctx.skip"),
    flagged(
      'it("runs", (ctx) => { setTimeout(() => ctx.skip()); });',
      "ctx.skip",
    ),
    {
      code: 'it("runs", (ctx) => { ctx.skip(); ctx.skip(); });',
      errors: [skipped("ctx.skip"), skipped("ctx.skip")],
    },
    flagged('it("runs", ({ skip }) => skip());', "skip"),
    flagged("beforeEach((ctx) => ctx.skip());", "ctx.skip"),
    flagged("afterEach(({ skip }) => skip());", "skip"),
    flagged('it("runs", (ctx) => ctx!.skip());', "ctx.skip"),
    flagged('it("runs", (ctx) => (ctx as Context).skip());', "ctx.skip"),
    flagged('test("runs", ({ skip: pass }) => pass());', "skip"),
    flagged('it.skip("runs", () => {});', "it.skip"),
    flagged('test.skip("runs", () => {});', "test.skip"),
    flagged('describe.skip("suite", () => {});', "describe.skip"),
    flagged('suite.skip("suite", () => {});', "suite.skip"),
    flagged('it.concurrent.skip("runs", () => {});', "it.skip"),
    flagged('describe.skip.each([1])("suite %i", () => {});', "describe.skip"),
    flagged('it.skipIf(isWindows)("runs", () => {});', "it.skipIf"),
    flagged('test.runIf(isLinux)("runs", () => {});', "test.runIf"),
    flagged(
      'describe.skipIf(isWindows)("suite", () => {});',
      "describe.skipIf",
    ),
    flagged("const pending = it.skip;", "it.skip"),
    flagged(
      source('import { it } from "vitest";', 'it.skip("runs", () => {});'),
      "it.skip",
    ),
    flagged(
      source(
        'import { it } from "vitest";',
        'it("runs", (ctx) => ctx.skip());',
      ),
      "ctx.skip",
    ),
    flagged(
      source(
        'import { test } from "vitest";',
        'test("runs", ({ skip }) => skip());',
      ),
      "skip",
    ),
    {
      code: 'it.skip("runs", (ctx) => ctx.skip());',
      errors: [skipped("it.skip"), skipped("ctx.skip")],
    },
  ],
});
