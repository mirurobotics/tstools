import { Linter, RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

import { miruConfig } from "./plugin.js";
import { varname } from "./varname.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

function tooShort(
  name: string,
  line: number,
  column: number,
): RuleTester.TestCaseError {
  return { messageId: "tooShort", data: { name, min: 3 }, line, column };
}

const TEST_CASE = source("function run() {", "  let tc = 1;", "}");

const TEST_FILES: readonly string[] = [
  "src/rules/varname.test.ts",
  "src/view.spec.tsx",
  "src/cli.test.mjs",
  "tests/run.ts",
  "src/__tests__/lib.ts",
];

const NON_TEST_FILES: readonly string[] = [
  "src/lib.ts",
  "src/contests/lib.ts",
  "src/test.ts",
  "src/lib.testing.ts",
];

ruleTester.run("varname", varname, {
  valid: [
    { code: TEST_CASE, options: [{ allow: ["tc"] }] },
    { code: TEST_CASE, options: [{ allow: ["TC"] }] },
    source("const xa = 1;", "export const xb = 2;", "declare const xc: 1;"),
    source(
      "namespace Ns { export const xa = 1; }",
      'declare module "md" { const xb: 1; }',
      "declare global { const xc: 1; }",
      "export {};",
    ),
    source(
      'import ab from "ab";',
      "function fn<T>() {}",
      "class Pt { xa = 1; }",
      "interface Ip { xb: number }",
      "type Ty = { xc: number };",
      "enum En { Va }",
      "namespace Ns {}",
    ),
    source(
      "declare function df(xa: number): void;",
      "function ov(xb: number): void;",
      "function ov(value: number) {}",
      "type Fn = (xc: number) => void;",
      "type Ct = new (xd: number) => Fn;",
      "interface Cs { (xe: number): void; new (xf: number): Cs }",
      "interface Ms { mt(xg: number): void }",
      "abstract class Ab { abstract am(xh: number): void; }",
    ),
    source(
      "function run({ xa, xb = 1 }) {",
      "  const { ya, yb = 2 } = point;",
      "}",
    ),
    source("function run(a, b) {", "  let i, ok, id, db, tx, rx;", "}"),
    source("function run() {", "  let ID, Ok, DB;", "}"),
    "function run(_, _x) {}",
    source("function run(abc) {", "  let äbc, 𝑥yz;", "}"),
  ],
  invalid: [
    {
      code: TEST_CASE,
      errors: [tooShort("tc", 2, 7)],
    },
    {
      code: source("function run() {", "  let xy = 1;", "}"),
      options: [{ allow: ["tc"] }],
      errors: [tooShort("xy", 2, 7)],
    },
    {
      code: source(
        "function run(pair) {",
        "  const xa = 1;",
        "  const [xb, ...xc] = pair;",
        "  const { key: xd, ...xe } = pair;",
        "  for (const xf in pair) {}",
        "  try {} catch (xg) {}",
        "}",
      ),
      errors: [
        tooShort("xa", 2, 9),
        tooShort("xb", 3, 10),
        tooShort("xc", 3, 17),
        tooShort("xd", 4, 16),
        tooShort("xe", 4, 23),
        tooShort("xf", 5, 14),
        tooShort("xg", 6, 17),
      ],
    },
    {
      code: source(
        "function run(pa, pb = 1) {",
        "  return [(ca) => ca, function (fa) {}];",
        "}",
        "class Pt {",
        "  constructor(private pp: number) {}",
        "  area(mp: number) {}",
        "}",
      ),
      errors: [
        tooShort("pa", 1, 14),
        tooShort("pb", 1, 18),
        tooShort("ca", 2, 12),
        tooShort("fa", 2, 33),
        tooShort("pp", 5, 23),
        tooShort("mp", 6, 8),
      ],
    },
    {
      code: source(
        "let xa = 1;",
        "var xb = 2;",
        "for (const xc of list) {}",
        "{ const xd = 3; }",
      ),
      errors: [
        tooShort("xa", 1, 5),
        tooShort("xb", 2, 5),
        tooShort("xc", 3, 12),
        tooShort("xd", 4, 9),
      ],
    },
    {
      code: source(
        "namespace Ns {",
        "  let xa = 1;",
        "  function run() { const xb = 2; }",
        "}",
      ),
      errors: [tooShort("xa", 2, 7), tooShort("xb", 3, 26)],
    },
    {
      code: source(
        "function run({ xa: ya }, point) {",
        "  const { xb: yb = 1 } = point;",
        "}",
      ),
      errors: [tooShort("ya", 1, 20), tooShort("yb", 2, 15)],
    },
    {
      code: source("function run() {", "  let äb = 1;", "  let 𝑥y = 2;", "}"),
      errors: [tooShort("äb", 2, 7), tooShort("𝑥y", 3, 7)],
    },
  ],
});

describe("varname test files", () => {
  const cwd = "/srv/tests/repo";
  const linter = new Linter({ cwd });
  const config: Linter.Config[] = [
    {
      files: ["**/*.ts", "**/*.tsx"],
      languageOptions: { parser: tseslint.parser },
    },
    ...miruConfig,
  ];

  function lint(code: string, file: string): Linter.LintMessage[] {
    return linter.verify(code, config, `${cwd}/${file}`);
  }

  it.each([
    ...TEST_FILES.map((file) => ({ file, ruleIds: [] })),
    ...NON_TEST_FILES.map((file) => ({
      file,
      ruleIds: ["miru/varname"],
    })),
  ])("should resolve $file from the lint cwd", ({ file, ruleIds }) => {
    const messages = lint(TEST_CASE, file);
    expect(messages.map((message) => message.ruleId)).toEqual(ruleIds);
  });

  it("should report other short names in test files", () => {
    const code = source("function run() {", "  let xy = 1;", "}");
    const messages = lint(code, "tests/run.ts");
    expect(messages.map((message) => message.ruleId)).toEqual(["miru/varname"]);
  });

  it("should not match non-code files named like tests", () => {
    const [message] = lint(TEST_CASE, "src/view.test.ts.snap");
    expect(message?.message).toMatch(/no matching configuration/iu);
  });
});
