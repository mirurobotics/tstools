import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { doclen } from "./doclen.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function fileDoc(count: number): string {
  const prose = Array.from({ length: count - 1 }, (_, i) => ` * Line ${i}.`);
  return source("/**", " * @packageDocumentation", ...prose, " */");
}

function tooLong(count: number, max = 1): RuleTester.TestCaseError {
  return { messageId: "tooLong", data: { count, max } };
}

function source(...lines: string[]): string {
  return lines.join("\n");
}

ruleTester.run("doclen", doclen, {
  valid: [
    source("/** Runs the job. */", "function run() {}"),
    source("/**", " * Runs the job.", " */", "function run() {}"),
    source("/**", " *", " * Runs the job.", " *", " */"),
    source("/* Runs", "   the", "   job. */"),
    source("// Runs", "// the", "// job."),
    "/***/",
    "/**/",
    "/** @type {number} */ const a = 1;",
    fileDoc(20),
    source("/**", " * @module", " * Jobs.", " */"),
    source("/**", " * @fileoverview", " * Jobs.", " */"),
    source("/**", " * @file Jobs.", " * Runs them.", " */"),
    source("/**", " * @fileOverview Jobs.", " * Runs them.", " */"),
    source("/**", " * @overview Jobs.", " * Runs them.", " */"),
    source("/**", " * Jobs.", " *", " * @packageDocumentation", " */"),
    source(
      "function run() {",
      "  /**",
      "   * Starts.",
      "   * Stops.",
      "   */",
      "  call();",
      "}",
    ),
  ],
  invalid: [
    {
      code: source(
        "/**",
        " * Runs the job.",
        " *",
        " * Retries on failure.",
        " */",
        "function run() {}",
      ),
      errors: [{ ...tooLong(3), line: 1, column: 1, endLine: 5 }],
    },
    {
      code: "/** Runs the job.\n * Retries on failure. */",
      errors: [tooLong(2)],
    },
    {
      code: "/**\r\n * Runs the job.\r\n * Retries on failure.\r\n */",
      errors: [tooLong(2)],
    },
    {
      code: source(
        "class Job {",
        "  /**",
        "   * Runs the job.",
        "   * Retries on failure.",
        "   */",
        "  run() {}",
        "}",
      ),
      errors: [{ ...tooLong(2), line: 2, column: 3 }],
    },
    {
      code: source(
        "describe('job', () => {",
        "  /**",
        "   * Runs the job.",
        "   * Retries on failure.",
        "   */",
        "  it('runs', () => {});",
        "});",
      ),
      errors: [tooLong(2)],
    },
    {
      code: source(
        "/**",
        " * Loads it.",
        " * @see https://a.io/@module/x",
        " */",
      ),
      errors: [tooLong(2)],
    },
    {
      code: source("/**", " * Wires jobs.", " * @Module({})", " */"),
      errors: [tooLong(2)],
    },
    {
      code: fileDoc(21),
      errors: [tooLong(21, 20)],
    },
  ],
});
