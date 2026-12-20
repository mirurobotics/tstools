import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { todoissue } from "./todoissue.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

function todo(line: number, column = 1): RuleTester.TestCaseError {
  return { messageId: "missingLink", data: { marker: "TODO" }, line, column };
}

ruleTester.run("todoissue", todoissue, {
  valid: [
    "// TODO: fix https://github.com/org/repo/issues/1",
    source("// TODO(ben): clean up", "// See (https://linear.app/org/ENG-1)."),
    source("// TODO:HTTPS://a.io/2", "// FIXME: Http://a.io"),
    "// TODO: see http:old|https://example.com/issues/3.",
    source("// TODO: a", "//// See https://a.io/1"),
    source("// TODOS are tracked.", "// TODO_LIST is a name.", "// FIXMEs."),
    source("// TODO, it signals intent.", "// TODO. Not one."),
    source("/**", " * TODO: fix", " * See https://a.io/7", " */"),
    source("/* TODO: fix */", "// https://a.io/8"),
    source("/* a", "   TODO: fix */", "// https://a.io/10"),
    'const note = "TODO: fix";',
  ],
  invalid: [
    {
      code: source("const a = 1;", "// TODO: handle retries"),
      errors: [todo(2)],
    },
    {
      code: "// FIXME: flaky",
      errors: [{ messageId: "missingLink", data: { marker: "FIXME" } }],
    },
    {
      code: "// TODO(ben): fix",
      errors: [todo(1)],
    },
    {
      code: "//// TODO: fix",
      errors: [todo(1)],
    },
    {
      code: "/* TODO: fix */",
      errors: [{ ...todo(1), endLine: 1 }],
    },
    {
      code: source("// TODO: support https:// URLs", "// and http://localhost"),
      errors: [todo(1)],
    },
    {
      code: source("// TODO: a", "// TODO: b https://a.io/4", "// TODO: c"),
      errors: [todo(1), todo(3)],
    },
    {
      code: source("// TODO: handle retries.", "//", "// See https://a.io/5."),
      errors: [todo(1)],
    },
    {
      code: source("// TODO: a", "////", "// See https://a.io/1"),
      errors: [todo(1)],
    },
    {
      code: source("// TODO: fix", "call();", "// See https://a.io/6."),
      errors: [todo(1)],
    },
    {
      code: source("call(); // TODO: fix", "// See https://a.io/9"),
      errors: [todo(1, 9)],
    },
    {
      code: source("/* TODO: fix */ call();", "// https://a.io/11"),
      errors: [{ ...todo(1), endLine: 1, endColumn: 16 }],
    },
    {
      code: source("// TODO: fix", "call(); // https://a.io/12"),
      errors: [todo(1)],
    },
    {
      code: source("// TODO fix it", "// FIXME"),
      errors: [
        todo(1),
        { messageId: "missingLink", data: { marker: "FIXME" }, line: 2 },
      ],
    },
    {
      code: source("/**", " * - TODO: b", " * TODO: c", " */"),
      errors: [
        { ...todo(2), endLine: 2, endColumn: 13 },
        { ...todo(3), endLine: 3, endColumn: 11 },
      ],
    },
  ],
});
