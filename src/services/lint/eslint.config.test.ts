import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

import config from "./eslint.config.js";

describe("shipped ESLint config", () => {
  it("should lint a .jsx component with browser globals", async () => {
    const code = "export const App = () => <a>{document.title}{missing}</a>;";
    expect(await ruleIds("src/app.jsx", code)).toEqual(["no-undef"]);
  });

  it.each(["tools/main.go", "docs/cli.md"])(
    "should not lint %s, which isn't code",
    async (filePath) => {
      const matched = await shippedEslint().calculateConfigForFile(filePath);
      expect(matched).toBeUndefined();
    },
  );

  it.each([
    ["src/main.ts", []],
    ["src/cli.test.ts", []],
    ["src/app.ts", ["no-console"]],
  ])("should lint console.log in %s with %j", async (filePath, expected) => {
    expect(await ruleIds(filePath, "console.log(1);")).toEqual(expected);
  });

  it.each([
    ["src/app.ts", "process.exit(1);", ["no-restricted-properties"]],
    ["src/app.ts", "process.abort();", ["no-restricted-properties"]],
    ["src/main.ts", "process.exit(1);", ["no-restricted-properties"]],
    ["scripts/run.mjs", "process.exit(1);", ["no-restricted-properties"]],
    [
      "src/app.ts",
      'import { exit } from "node:process";\n\nexit(1);',
      ["no-restricted-imports"],
    ],
    [
      "src/app.ts",
      'import { abort } from "process";\n\nabort();',
      ["no-restricted-imports"],
    ],
    ["src/main.ts", "process.exitCode = 1;", []],
    [
      "src/main.ts",
      'import process from "node:process";\n\nprocess.exitCode = 1;',
      [],
    ],
    ["src/app.test.ts", "process.exit(1);", []],
    ["src/app.test.ts", 'import { exit } from "process";\n\nexit(1);', []],
  ])("should lint %s: %s as %j", async (filePath, code, expected) => {
    expect(await ruleIds(filePath, code)).toEqual(expected);
  });

  it("should allow a test fixture to call its use callback", async () => {
    const code = "test.extend({ db: async ({}, use) => { await use(1); } });";
    expect(await hookRuleIds("src/db.test.ts", code)).toEqual([]);
  });

  it("should report a hook called conditionally in a component", async () => {
    const code = "export function App(on: boolean) { if (on) { useState(); } }";
    expect(await hookRuleIds("src/app.tsx", code)).toEqual([
      "react-hooks/rules-of-hooks",
    ]);
  });
});

async function hookRuleIds(
  filePath: string,
  code: string,
): Promise<Array<string | null>> {
  return (await ruleIds(filePath, code)).filter(
    (ruleId) => ruleId === null || ruleId.startsWith("react-hooks/"),
  );
}

async function ruleIds(
  filePath: string,
  code: string,
): Promise<Array<string | null>> {
  const results = await shippedEslint().lintText(code, { filePath });
  return results
    .flatMap((result) => result.messages)
    .map((message) => message.ruleId);
}

function shippedEslint(): ESLint {
  return new ESLint({ overrideConfigFile: true, overrideConfig: config });
}
