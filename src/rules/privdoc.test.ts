import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { privdoc } from "./privdoc.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function outsideApi(line: number): RuleTester.TestCaseError {
  return { messageId: "outsideApi", line };
}

function source(...lines: string[]): string {
  return lines.join("\n");
}

ruleTester.run("privdoc", privdoc, {
  valid: [
    source("/** Runs the job. */", "export function run() {}"),
    source("// Runs the job.", "export default function () {}"),
    source("/** Runs the job. */", "function run() {}", "export { run };"),
    source("/** Runs the job. */", "function run() {}", "export default run;"),
    source("/** Runs the job. */", "function run() {}", "export = run;"),
    source("/** A job. */", "interface Job {}", "export type { Job };"),
    source("/** Retry counts. */", "const a = 1, b = 2;", "export { a };"),
    source("export const retries = 3; // attempts", "const timeout = 5;"),
    source(
      "export namespace jobs {",
      "  /** Runs the job. */",
      "  export function run() {}",
      "}",
    ),
    source(
      "/** Settings. */",
      "const config = {};",
      "export default config satisfies object;",
    ),
    source(
      "/** Settings. */",
      "const config = {};",
      "export = config as object;",
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "module.exports = run;",
    ),
    source("/** Runs the job. */", "function run() {}", "exports.run = run;"),
    source(
      "/** Runs the job. */",
      "function run() {}",
      'module["exports"] = run;',
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "module.exports.jobs = { run };",
    ),
    source(
      "namespace jobs {",
      "  // Warm the cache.",
      "  warmCache();",
      "  // The job type.",
      "  import Job = types.Job;",
      "}",
    ),
    source("// Jobs.", "", "function run() {}"),
    source("// fs is imported.", 'import fs from "node:fs"; // for files'),
    source("// Runs the job.", "main();"),
    source("function run(", "  // The job id.", "  id: string,", ") {}"),
    source(
      "// eslint-disable-next-line no-console",
      "function log() {}",
      "/* eslint-disable no-console */",
      "function warn() {}",
      "// @ts-expect-error untyped",
      "const value: number = untyped;",
      "const id = 1; // eslint-disable-line no-console",
    ),
    source(
      'declare module "jobs" {',
      "  /** Runs the job. */",
      "  function run(): void;",
      "}",
      "/** Retries left. */",
      "declare const retries: number;",
    ),
    { code: "/** Runs the job. */\nfunction run(): void;", filename: "a.d.ts" },
    source("#!/usr/bin/env node", "function main() {}"),
    source("/* v8 ignore next */", "function run() {}"),
    source("/* c8 ignore next */", "function run() {}"),
    source("/* istanbul ignore next */", "function run() {}"),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "export const jobs = { run };",
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "const jobs = { run };",
      "export { jobs };",
    ),
    source("/**", " * @type {number}", " */", "const retries = 3;"),
    source(
      '/** @import { Job } from "./job.js" */',
      "const retries = 3;",
      "/** @satisfies {Config} */",
      "const config = {};",
      "/** @template K, V */",
      "function identity(value) {}",
      "/** @typedef {{ id: string }} Job */",
      "const jobs = [];",
      "/**",
      " * @typedef {object} Task",
      " * @property {string} id",
      " */",
      "const tasks = [];",
    ),
    source(
      "/**",
      " * @param {number} value",
      " * @param {number} [retries=3]",
      " * @arg {object} [options]",
      " * @argument {number} options.timeout",
      " * @returns {number}",
      " * @return {number}",
      " */",
      "function double(value, retries) {}",
    ),
    source(
      "/** @type {",
      " * { retries: number }",
      " * } */",
      "const options = { retries: 3 };",
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "export const jobs = [run];",
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "const jobs = { run };",
      "export const api = { ...jobs };",
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "/** Stops the job. */",
      "function stop() {}",
      "export const job = enabled ? run : (custom ?? stop);",
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "export const job = run ?? fallback;",
    ),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "export default (initialize(), run);",
    ),
  ],
  invalid: [
    {
      code: source("/** @returns The job id. */", "function run() {}"),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "/** @param {number} value The input. */",
        "function double(value) {}",
        "/** @template T The element type. */",
        "function first(items) {}",
        "/** @returns Nothing. */",
        "function stop() {}",
        "/** @param retries=3 Number of retries. */",
        "function retry(retries) {}",
      ),
      errors: [outsideApi(1), outsideApi(3), outsideApi(5), outsideApi(7)],
    },
    {
      code: source(
        "/**",
        " * @deprecated",
        " * Runs the job.",
        " */",
        "function run() {}",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "// First.",
        "const first = second;",
        "const second = first;",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source("/**", " * Runs the job.", " */", "function run() {}"),
      errors: [{ ...outsideApi(1), column: 1, endLine: 3 }],
    },
    {
      code: source(
        "// Runs the job.",
        "// Retries on failure.",
        "function run() {}",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "// eslint-disable-next-line no-console",
        "// Logs the job.",
        "function log() {}",
      ),
      errors: [outsideApi(2)],
    },
    {
      code: "const retries = 3; // attempts",
      errors: [{ ...outsideApi(1), column: 20 }],
    },
    {
      code: source("type Id = string; /* uuid */", "const id = 1;"),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "export namespace jobs {",
        "  /** Helps. */",
        "  function helper() {}",
        "}",
      ),
      errors: [outsideApi(2)],
    },
    {
      code: source(
        "namespace jobs {",
        "  /** Runs the job. */",
        "  export function run() {}",
        "}",
      ),
      errors: [outsideApi(2)],
    },
    {
      code: source(
        "/** Runs the job. */",
        "function run() {}",
        "module.run = run;",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "/** Runs the job. */",
        "function run() {}",
        "module[exports] = run;",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "/** Internal key. */",
        "const secret = Symbol();",
        "export const api = { [secret]: true };",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "/** Whether jobs run. */",
        "const enabled = true;",
        "export const job = enabled ? run : stop;",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "export const retries = 3;",
        "/** Seconds. */",
        "let timeout = 5;",
      ),
      errors: [outsideApi(2)],
    },
    {
      code: source(
        "export { run };",
        "function run() {} // starts",
        "function stop() {} // halts",
      ),
      errors: [outsideApi(3)],
    },
  ],
});
