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
    source("/**", " * @type {number}", " */", "const retries = 3;"),
    source(
      '/** @import { Job } from "./job.js" */',
      "const retries = 3;",
      '/** @import { Task } from "@acme/jobs" */',
      "const limit = 3;",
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
      " * @param {number[]} [delays=[]]",
      ' * @param {string} [owner="@admin"]',
      " * @arg {object} [options]",
      " * @argument {number} options.timeout",
      " * @returns {number}",
      " * @return {number}",
      " */",
      "function double(value, retries, delays, owner) {}",
    ),
    source(
      "/** @type {",
      " * { retries: number }",
      " * } */",
      "const options = { retries: 3 };",
    ),
    source(
      "/** @extends {Base<string>} */",
      "class Job extends Base {}",
      "/** @augments {Base} */",
      "class Task extends Base {}",
      "/** @implements {Runner} */",
      "class Worker {}",
      "/** @extends Base<Map<string, number[]>> */",
      "class Queue extends Base {}",
      "/** @implements Runner */",
      "class Pool {}",
      "/**",
      " * @overload",
      " * @param {string} value",
      " * @returns {void}",
      " */",
      "function parse(value) {}",
      "/** @constructor */",
      "function Scheduler() {}",
      "class Registry {",
      "  /**",
      "   * @private",
      "   * @readonly",
      "   */",
      "  size = 0;",
      "}",
    ),
    source(
      "/** @class */",
      "function Pool() {}",
      "/** @enum {string} */",
      "const Status = {};",
      "/** @callback Handler */",
      "/** @this {Pool} */",
      "function drain() {}",
      '/** @type {"{"} @readonly */',
      'const open = "{";',
      "/** @type {'}'} */",
      'const close = "}";',
      "class Worker {",
      "  /** @public @override */",
      "  run() {}",
      "  /** @protected */",
      "  stop() {}",
      "}",
    ),
  ],
  invalid: [
    {
      code: source("//* @private", "const queue = [];"),
      errors: [outsideApi(1)],
    },
    {
      code: source("/** @private Internal queue. */", "class Queue {}"),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "/** @extends Base<T> The base queue. */",
        "class Queue extends Base {}",
      ),
      errors: [outsideApi(1)],
    },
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
        "/** @param [retries=3] Retries, in [0, 5] */",
        "function backoff(retries) {}",
      ),
      errors: [
        outsideApi(1),
        outsideApi(3),
        outsideApi(5),
        outsideApi(7),
        outsideApi(9),
      ],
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
  ],
});
