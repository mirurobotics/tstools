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
    source(
      "export class Job {",
      "  /** Runs the job. */",
      "  run() {}",
      "  /** Retries left. */",
      "  protected retries = 3; // attempts",
      "  private options: {",
      "    timeout: number;",
      "  };",
      "}",
    ),
    source(
      "export interface Job {",
      "  /** The job id. */",
      "  id: string;",
      "  name: string; // label",
      "  /** Runs the job. */",
      "  run(): void;",
      "  options: {",
      "    // Seconds.",
      "    timeout: number;",
      "  };",
      "}",
    ),
    source(
      "export enum Color {",
      "  Red, // warm",
      "  // Cool.",
      "  Blue,",
      "}",
    ),
    source("export const retries = 3; // attempts", "const timeout = 5;"),
    source(
      "export const Job = class {",
      "  /** Runs the job. */",
      "  run() {}",
      "};",
    ),
    source(
      "export namespace jobs {",
      "  /** Runs the job. */",
      "  export function run() {}",
      "}",
    ),
    source(
      "export const make = () =>",
      "  class {",
      "    /** Runs the job. */",
      "    private run() {}",
      "  };",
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
      "export function run(options: {",
      "  // Seconds.",
      "  timeout: number;",
      "}) {}",
    ),
    source(
      'describe("job", () => {',
      "  class Fake {",
      "    /** Hidden. */",
      "    private run() {}",
      "  }",
      "});",
    ),
    source(
      "function run() {",
      "  class Job {",
      "    /** Runs the job. */",
      "    run() {}",
      "  }",
      "}",
    ),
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
    source("/**", " * @type {number}", " */", "const retries = 3;"),
  ],
  invalid: [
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
        "export class Job {",
        "  /** Hidden. */",
        "  private retries = 3;",
        "  /** Hidden. */",
        "  #id = 1;",
        "  #run() {} // hidden",
        "  private options: {",
        "    // Seconds.",
        "    timeout: number;",
        "  };",
        "}",
      ),
      errors: [outsideApi(2), outsideApi(4), outsideApi(6), outsideApi(8)],
    },
    {
      code: source(
        "abstract class Job {",
        "  /** Runs the job. */",
        "  abstract run(): void;",
        "  /** Retries left. */",
        "  abstract retries: number;",
        "  /** The job id. */",
        "  abstract accessor id: string;",
        "  /** The job name. */",
        '  accessor name = "";',
        "  /** Hidden. */",
        "  private declare owner: string;",
        "}",
      ),
      errors: [
        outsideApi(2),
        outsideApi(4),
        outsideApi(6),
        outsideApi(8),
        outsideApi(10),
      ],
    },
    {
      code: source(
        "interface Job {",
        "  /** Calls the job. */",
        "  (): void;",
        "  /** Builds a job. */",
        "  new (): Job;",
        "  /** Extra fields. */",
        "  [key: string]: unknown;",
        "}",
      ),
      errors: [outsideApi(2), outsideApi(4), outsideApi(6)],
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
      code: source("class Job {", "  /** Runs the job. */", "  run() {}", "}"),
      errors: [outsideApi(2)],
    },
    {
      code: source(
        "interface Job {",
        "  // The job id.",
        "  id: string;",
        "  name: string; // label",
        "}",
      ),
      errors: [outsideApi(2), outsideApi(4)],
    },
    {
      code: source("enum Color {", "  Red, // warm", "  Blue,", "}"),
      errors: [outsideApi(2)],
    },
    {
      code: source(
        "function run(options: {",
        "  // Seconds.",
        "  timeout: number;",
        "}) {}",
      ),
      errors: [outsideApi(2)],
    },
    {
      code: source(
        "const run = (options: {",
        "  // Seconds.",
        "  timeout: number;",
        "}) => options;",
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
