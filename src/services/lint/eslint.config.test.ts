import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

import config from "./eslint.config.js";

describe("shipped ESLint config", () => {
  it("should allow a test fixture to call its use callback", async () => {
    const code = "test.extend({ db: async ({}, use) => { await use(1); } });";
    expect(await hookRuleIds("src/db.test.ts", code)).toEqual([]);
  });

  it("should report a hook called conditionally in a component", async () => {
    const code =
      "export function App(on: boolean) { if (on) { useState(); } }";
    expect(await hookRuleIds("src/app.tsx", code)).toEqual([
      "react-hooks/rules-of-hooks",
    ]);
  });
});

async function hookRuleIds(
  filePath: string,
  code: string,
): Promise<Array<string | null>> {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: config,
  });
  const results = await eslint.lintText(code, { filePath });
  return results
    .flatMap((result) => result.messages)
    .map((message) => message.ruleId)
    .filter((ruleId) => ruleId === null || ruleId.startsWith("react-hooks/"));
}
