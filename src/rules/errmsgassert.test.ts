import { Linter, RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

import { errmsgassert } from "./errmsgassert.js";
import { miruConfig } from "./plugin.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function invalid(code: string, column: number): RuleTester.InvalidTestCase {
  return { code, errors: [{ messageId: "messageText", column }] };
}

ruleTester.run("errmsgassert", errmsgassert, {
  valid: [
    "expect(run).toThrow();",
    "expect(run).toThrow(RangeError);",
    "expect(run).toThrowError(errors.ParseError);",
    "await expect(run()).rejects.toThrow(RangeError);",
    "expect(run).toThrow(expected);",
    'expect(run).toThrow({ code: "E_RUN" });',
    "expect(run).toThrow({ [message]: 1 });",
    'expect(err).toMatchObject({ code: "E_RUN" });',
    "expect(err.code).toBe(1);",
    "expect(err.messages).toEqual([]);",
    "expect(err[message]).toBe(1);",
    "expect(run, err.message).toBe(1);",
    "expect.any(err.message);",
    "check(err.message).toBe(1);",
    'log.info(err.message, "ran");',
    "assert.throws(run, RangeError);",
    'assert.throws(run, { code: "E_RUN" });',
    "assert.throws(run, new RangeError());",
    'expect(run).toThrow(new Point("x"));',
    "assert.ok(err.code, err.message);",
    "assert.equal(err.code, 1, err.message);",
    "assert.fail(err.message);",
    "assert.isTrue(err.code === 1, err.message);",
    'helper.toThrow("could not run");',
    'expect(err).toHaveProperty("message");',
    'expect(err).toHaveProperty("code", "E_RUN");',
    'expect.extend(matchers).toThrow("could not run");',
    "assert.ok(err.code);",
    "check.equal(err.message, 1);",
    'expect(typeof err.message).toBe("string");',
    "expect(log).toContain(err.message);",
    "expect(err).toEqual(new Error());",
    "expect(point).toEqual(new Point(1, 2));",
    "assert(err.code);",
    "assert(err.code === 1, err.message);",
    'import assert from "node:assert";\nassert.throws(run, RangeError, "x");',
    'import assert from "node:assert/strict";\nassert.throws(run, RangeError, "x");',
    'import assert from "assert";\nassert.throws(run, RangeError, "x");',
    'import assert from "node:assert";\nassert.throws(run, "should throw");',
    'import { assert } from "chai";\nassert.throws(run, RangeError);',
    'import assert from "node:assert";\nassert.doesNotThrow(run, "x");',
  ],
  invalid: [
    invalid('expect(run).toThrow("could not run");', 21),
    invalid('expect(run).toThrowError("could not run");', 26),
    invalid("expect(run).toThrow(/could not/u);", 21),
    invalid("expect(run).toThrow(`could not ${verb}`);", 21),
    invalid('expect(run).toThrow({ message: "could not run" });', 21),
    invalid('expect(run).toThrow({ "message": "could not run" });', 21),
    invalid('expect(run).toThrow({ ["message"]: "could not run" });', 21),
    invalid('await expect(run()).rejects.toThrow("could not run");', 37),
    invalid('expect(run).not.toThrow("could not run");', 25),
    invalid("expect(run).toThrowErrorMatchingSnapshot();", 1),
    invalid("expect(run).toThrowErrorMatchingInlineSnapshot();", 1),
    invalid('expect(err.message).toBe("could not run");', 8),
    invalid("expect(err?.message).toMatch(/could not/u);", 8),
    invalid('expect(err["message"]).toContain("could");', 8),
    invalid('expect((err as Error).message).toBe("x");', 8),
    invalid('expect.soft(err.message).toBe("could not run");', 13),
    invalid('assert.equal(err.message, "could not run");', 14),
    invalid("assert.match(err.message, /could not/u);", 14),
    invalid(
      'import assert from "node:assert";\nassert.throws(run, /could not/u);',
      20,
    ),
    invalid('assert.throws(run, "could not run");', 20),
    invalid("assert.throws(run, RangeError, /could not/u);", 32),
    invalid('assert.throws(run, RangeError, "could not run");', 32),
    invalid(
      'import assert from "node:assert";\nassert.rejects(run(), { message: "could not run" });',
      23,
    ),
    invalid(
      'import assert from "node:assert";\nassert.throws(run, new Error("could not run"));',
      20,
    ),
    invalid('expect(run).toThrow(new Error("could not run"));', 21),
    invalid('expect(run).toThrow(new RegExp("could not"));', 21),
    invalid(
      'import assert from "node:assert";\nassert.throws(run, new RegExp("x"));',
      20,
    ),
    invalid('assert.throws(run, RangeError, RegExp("could not"));', 32),
    invalid('assert.equal("could not run", err.message);', 31),
    invalid("assert.ok(err.message);", 11),
    invalid('assert.ok(err.message === "could not run");', 11),
    invalid('expect(err.message === "x" || done).toBe(true);', 8),
    invalid('expect(err.message as string).toBe("x");', 8),
    invalid('expect(err.message!).toBe("x");', 8),
    invalid('expect(err.message.includes("could")).toBe(true);', 8),
    invalid('expect(err).toHaveProperty("message", "x");', 1),
    invalid('await expect(run()).rejects.toMatchObject({ message: "x" });', 43),
    invalid('expect("could not run").toBe(err.message);', 30),
    invalid('expect("could not run").toEqual(err.message);', 33),
    invalid('expect("could not run").toStrictEqual(err?.message);', 39),
    invalid('expect(err).toEqual(new Error("could not run"));', 21),
    invalid('expect(err).toStrictEqual({ message: "could not run" });', 27),
    invalid(
      'await expect(run()).rejects.toEqual(new errors.ParseError("x"));',
      37,
    ),
    invalid("assert(err.message);", 8),
    invalid('assert(err.message === "could not run");', 8),
    invalid("expect(/could not/u.test(err.message)).toBe(true);", 8),
    invalid("assert.ok(String(err.message));", 11),
    invalid("expect(!err.message).toBe(false);", 8),
    invalid('expect(await translate(err.message)).toBe("x");', 8),
    invalid('expect(`${err.message}`).toBe("x");', 8),
    invalid('expect(done ? err.message : "").toBe("x");', 8),
    invalid("expect(err.message ? 1 : 0).toBe(1);", 8),
    invalid('expect(done ? "" : err.message).toBe("x");', 8),
    invalid('assert.throw(run, "could not run");', 19),
    invalid('assert.Throw(run, "could not run");', 19),
    invalid("assert.doesNotThrow(run, RangeError, /could not/u);", 38),
    invalid('assert.strictEqual("could not run", err.message);', 37),
    invalid('assert.deepStrictEqual("could not run", err.message);', 41),
    invalid(
      'import { assert } from "chai";\nassert.throws(run, "could not run");',
      20,
    ),
    invalid(
      'import { assert } from "vitest";\nassert.throws(run, RangeError, /could not/u);',
      32,
    ),
    invalid(
      'import { assert } from "chai";\nassert.throws(run, RangeError, "could not run");',
      32,
    ),
  ],
});

describe("errmsgassert test files", () => {
  const cwd = "/srv/tests/repo";
  const linter = new Linter({ cwd });
  const config: Linter.Config[] = [
    { files: ["**/*.ts"], languageOptions: { parser: tseslint.parser } },
    ...miruConfig,
  ];
  const code = 'expect(run).toThrow("could not run");';

  it.each([
    { file: "src/lib.test.ts", ruleIds: ["miru/errmsgassert"] },
    { file: "tests/run.ts", ruleIds: ["miru/errmsgassert"] },
    { file: "src/lib.ts", ruleIds: [] },
  ])("should lint $file only if it is a test file", ({ file, ruleIds }) => {
    const messages = linter.verify(code, config, `${cwd}/${file}`);
    expect(messages.map((message) => message.ruleId)).toEqual(ruleIds);
  });
});
