import { Linter, RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

import { fieldassert } from "./fieldassert.js";
import { miruConfig } from "./plugin.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function expects(...subjects: string[]): string {
  return source(...subjects.map((subject) => `expect(${subject}).toBe(1);`));
}

function repeat(line: string): string {
  return source(line, line, line, line);
}

function source(...lines: string[]): string {
  return lines.join("\n");
}

function tooMany(
  receiver: string,
  count: number,
  line: number,
): RuleTester.TestCaseError {
  return { messageId: "tooMany", data: { receiver, count, max: 3 }, line };
}

ruleTester.run("fieldassert", fieldassert, {
  valid: [
    source(
      "function outer() {",
      "  expect(req.a).toBe(1);",
      "  expect(req.b).toBe(1);",
      "  const inner = () => {",
      "    expect(req.c).toBe(1);",
      "    expect(req.d).toBe(1);",
      "  };",
      "}",
    ),
    repeat("expect(req.a).not.toBe(1);"),
    repeat("await expect(req.a).resolves.toBe(1);"),
    repeat("expect(req.a).toMatchObject({});"),
    repeat("expect.soft(req.a).not.toBe(1);"),
    repeat("check(req.a).toBe(1);"),
    repeat("check.soft(req.a).toBe(1);"),
    repeat("expect.any(req.a).toBe(1);"),
    repeat("assert.ok(req.a);"),
    repeat("assert.equal(1, req.a);"),
    repeat("check.equal(req.a, 1);"),
    repeat("expect(req).toBe(1);"),
    repeat("expect(rows[0]).toBe(1);"),
    repeat("expect(req.trim()).toBe(1);"),
    repeat("expect(getReq().method).toBe(1);"),
    repeat("expect(vi.mocked(f).mock.calls).toEqual([]);"),
    expects("req.a", "req.b", "res.a", "res.b"),
    expects("req.a", "req.b", "req.c"),
  ],
  invalid: [
    {
      code: source(
        "function outer() {",
        "  expect(req.a).toBe(1);",
        "  expect(req.b).toBe(1);",
        "  items.forEach(() => {});",
        "  expect(req.c).toBe(1);",
        "  expect(req.d).toBe(1);",
        "}",
      ),
      errors: [tooMany("req", 4, 2)],
    },
    {
      code: source(
        expects("req.a", "req.b", "req.c", "req.d"),
        expects("res.a", "res.b", "res.c", "res.d"),
      ),
      errors: [tooMany("req", 4, 1), tooMany("res", 4, 5)],
    },
    {
      code: source(
        'it("reads", () => {',
        expects("req.a", "req.b", "req.c", "req.d", "req.e"),
        "});",
      ),
      errors: [tooMany("req", 5, 2)],
    },
    {
      code: source(
        "expect(req.a).toBe(1);",
        "expect(req.b).toEqual([]);",
        "expect(req.c).toStrictEqual({});",
        "expect(req.d).toEqual([]);",
      ),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: source(
        "assert.equal(req.a, 1);",
        "assert.strictEqual(req.b, 1);",
        "assert.deepStrictEqual(req.c, {});",
        "assert.deepEqual(req.d, {});",
      ),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: repeat("expect.soft(req.a).toBe(1);"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: source(
        "expect(req.a).toBe(1);",
        "assert.equal(req.b, 1);",
        "expect.soft(req.c).toEqual([]);",
        "assert.strictEqual(req.d, 1);",
      ),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "req.d.e"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "req.items[0]"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("rows[0].id", "rows[1].id", "rows[2].id", "rows[3].id"),
      errors: [tooMany("rows", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "req.token.trim()"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "req?.d"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "req.d as string"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "req.d!"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "req.d satisfies string"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "<string>req.d"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "await req.d"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("req.a", "req.b", "req.c", "!req.d"),
      errors: [tooMany("req", 4, 1)],
    },
    {
      code: expects("this.a", "this.b", "this.c", "this.d"),
      errors: [tooMany("this", 4, 1)],
    },
  ],
});

describe("fieldassert test files", () => {
  const cwd = "/srv/tests/repo";
  const linter = new Linter({ cwd });
  const config: Linter.Config[] = [
    { files: ["**/*.ts"], languageOptions: { parser: tseslint.parser } },
    ...miruConfig,
  ];
  const code = repeat("assert.equal(opts.a, 1);");

  it.each([
    { file: "src/lib.test.ts", ruleIds: ["miru/fieldassert"] },
    { file: "test/api.ts", ruleIds: ["miru/fieldassert"] },
    { file: "tests/run.ts", ruleIds: ["miru/fieldassert"] },
    { file: "src/lib.ts", ruleIds: [] },
  ])("should lint $file only if it is a test file", ({ file, ruleIds }) => {
    const messages = linter.verify(code, config, `${cwd}/${file}`);
    expect(messages.map((message) => message.ruleId)).toEqual(ruleIds);
  });
});
