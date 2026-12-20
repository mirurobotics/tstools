import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { straycomment } from "./straycomment.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

ruleTester.run("straycomment", straycomment, {
  valid: [
    source("const ids = [];", "", "// Runs the job.", "function run() {}"),
    source("const ids = [];", "", "/**", " * Runs the job.", " */", "run();"),
    source("const ids = [];", "", "// First,", "// second.", "run();"),
    source("const ids = [];", "const retries = 3; // Attempts."),
    source("const ids = [];", "/* Attempts. */ const retries = 3;"),
    source("class Job {", "  // Retries left.", "  retries = 3;", "}"),
    source("class Job { // Holds a job.", "  retries = 3;", "}"),
    source("const config = {", "  // Seconds.", "  timeout: 5,", "};"),
    source("import {", "  // Reads files.", "  readFile,", '} from "fs";'),
    source("function run(", "  // Job id.", "  id: string,", ") {}"),
    source("const port = 80;", "", "// Starts the server.", "listen(port);"),
    source("// Copyright 2026 Example.", "", "export const retries = 3;"),
    source(
      "/** @packageDocumentation */",
      "",
      "// Header note.",
      "",
      "export const retries = 3;",
    ),
    source("#!/usr/bin/env node", "", "run();"),
    source("// Only a comment."),
    source(
      "function run() {",
      "  call();",
      "",
      "  // funccomment reports this.",
      "",
      "  call();",
      "}",
    ),
    source(
      "export const retries = 3;",
      "",
      "/* eslint-disable no-console */",
      "",
      "console.log(retries);",
    ),
    source(
      "export const retries = 3;",
      "",
      "// eslint-disable-next-line no-console",
      "// @ts-expect-error untyped",
      "",
      "console.log(retries);",
    ),
  ],
  invalid: [
    {
      code: source(
        "export const retries = 3;",
        "",
        "// ----------------",
        "// Helpers",
        "// ----------------",
        "",
        "export function run() {}",
      ),
      errors: [{ messageId: "stray", line: 3 }],
    },
    {
      code: source(
        "class Job {",
        "  retries = 3;",
        "",
        "  // Fields below.",
        "",
        "  timeout = 5;",
        "}",
      ),
      errors: [{ messageId: "stray", line: 4 }],
    },
    {
      code: source(
        "const config = {",
        "  retries: 3,",
        "",
        "  /* More settings. */",
        "",
        "  timeout: 5,",
        "};",
      ),
      errors: [{ messageId: "stray", line: 4 }],
    },
    {
      code: source("export function run() {}", "", "// TODO: more"),
      errors: [{ messageId: "stray", line: 3 }],
    },
    {
      code: source("class Job {", "  retries = 3;", "  // Last.", "}"),
      errors: [{ messageId: "stray", line: 3 }],
    },
    {
      code: source("run(", "  first,", "  // Last.", ");"),
      errors: [{ messageId: "stray", line: 3 }],
    },
    {
      code: source("const ids = [", "  1,", "  // Last.", "];"),
      errors: [{ messageId: "stray", line: 3 }],
    },
    {
      code: source(
        "export const retries = 3;",
        "",
        "// eslint-disable-next-line no-console",
        "// Logs it.",
        "",
        "console.log(retries);",
      ),
      errors: [{ messageId: "stray", line: 4 }],
    },
    {
      code: source(
        "export const retries = 3;",
        "",
        "// First note.",
        "",
        "// Second note.",
        "",
        "export const timeout = 5;",
      ),
      errors: [
        { messageId: "stray", line: 3 },
        { messageId: "stray", line: 5 },
      ],
    },
    {
      code: source(
        'describe("job", () => {',
        '  it("retries", () => {});',
        "",
        "  // Timeouts.",
        "",
        '  it("times out", () => {});',
        "});",
      ),
      errors: [{ messageId: "stray", line: 4 }],
    },
  ],
});
