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
      "/** Runs the job. */",
      "function run() {}",
      "module.exports = run;",
    ),
    source("/** Runs the job. */", "function run() {}", "exports.run = run;"),
    source(
      "/** Runs the job. */",
      "function run() {}",
      "module.exports = exports = run;",
    ),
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
  ],
  invalid: [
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
        "/** Runs the job. */",
        "function run() {}",
        "{",
        "  const exports = {};",
        "  exports.run = run;",
        "}",
        "function wrap(module) {",
        "  module.exports = run;",
        "}",
        "exports = run;",
      ),
      errors: [outsideApi(1)],
    },
    {
      code: source(
        "/** Internal installer. */",
        "function install(value) {",
        "  exports.value = value;",
        "}",
      ),
      errors: [outsideApi(1)],
    },
  ],
});
