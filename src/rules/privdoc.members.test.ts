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
    source(
      "export const Job = class {",
      "  /** Runs the job. */",
      "  run() {}",
      "};",
    ),
    source(
      "export const make = () =>",
      "  class {",
      "    /** Runs the job. */",
      "    private run() {}",
      "  };",
    ),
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
    source("declare class Job {", "  /** Runs. */", "  run(): void;", "}"),
    source(
      "function run() {",
      "  class Job {",
      "    /** Runs the job. */",
      "    run() {}",
      "  }",
      "}",
    ),
  ],
  invalid: [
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
        "  private declare limits: {",
        "    // Attempts.",
        "    retries: number;",
        "  };",
        "}",
      ),
      errors: [
        outsideApi(2),
        outsideApi(4),
        outsideApi(6),
        outsideApi(8),
        outsideApi(12),
      ],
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
      code: source("class Job {", "  /** Runs the job. */", "  run() {}", "}"),
      errors: [outsideApi(2)],
    },
    {
      code: source(
        "class Impl implements Job {",
        "  /** {@inheritDoc Job.run} */",
        "  run() {}",
        "}",
      ),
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
  ],
});
