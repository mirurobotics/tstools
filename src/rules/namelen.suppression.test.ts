import { Linter } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

import { miruConfig } from "./plugin.js";

function source(...lines: string[]): string {
  return lines.join("\n");
}

describe("namelen suppression", () => {
  const cwd = "/srv/tests/repo";
  const linter = new Linter({ cwd });
  const config: Linter.Config[] = [
    {
      files: ["**/*.ts"],
      languageOptions: { parser: tseslint.parser },
    },
    ...miruConfig,
  ];

  function reportedLines(code: string): number[] {
    return linter
      .verify(code, config, `${cwd}/src/lib.ts`)
      .filter((message) => message.ruleId === "miru/namelen")
      .map((message) => message.line);
  }

  it("should suppress a name disabled on its declaring line", () => {
    const code = source(
      "function run() {",
      "  const localNameOverTheLimit = 1; // eslint-disable-line miru/namelen",
      "  const localNameAtTheLimitX = 2;",
      "  const otherNameOverTheLimit = 3;",
      "}",
    );
    expect(reportedLines(code)).toEqual([4]);
  });

  it("should suppress a name disabled on the line above", () => {
    const code = source(
      "function run() {",
      "  // eslint-disable-next-line miru/namelen",
      "  const localNameOverTheLimit = 1;",
      "  const localNameAtTheLimitX = 2;",
      "  const otherNameOverTheLimit = 3;",
      "}",
    );
    expect(reportedLines(code)).toEqual([5]);
  });

  it("should not suppress with a distant or other rule's comment", () => {
    const code = source(
      "function run() {",
      "  // eslint-disable-next-line miru/namelen",
      "  const localNameAtTheLimitX = 1;",
      "  const localNameOverTheLimit = 2;",
      "  // eslint-disable-next-line miru/funclen",
      "  const otherNameOverTheLimit = 3;",
      "}",
    );
    expect(reportedLines(code)).toEqual([4, 6]);
  });
});
