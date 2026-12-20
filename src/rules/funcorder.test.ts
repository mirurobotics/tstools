import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";

import { funcorder } from "./funcorder.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

function source(...lines: string[]): string {
  return lines.join("\n");
}

ruleTester.run("funcorder", funcorder, {
  valid: [
    source("function main() {", "  helper();", "}", "function helper() {}"),
    source("function helper() {}", "helper();"),
    source("function walk() {", "  walk();", "}"),
    source(
      "function odd() {",
      "  even();",
      "}",
      "function even() {",
      "  odd();",
      "}",
    ),
    source(
      "function helper() {}",
      "function main(helper: () => void) {",
      "  helper();",
      "}",
    ),
    source("function main() {", "  function helper() {}", "  helper();", "}"),
    source(
      "class Job {",
      "  key() {}",
      "  run() {",
      "    this.#step();",
      "    this[key]();",
      "  }",
      "  #step() {}",
      "}",
    ),
    source(
      "const make = () => class {",
      "  step() {}",
      "  run() {",
      "    this.step();",
      "  }",
      "};",
    ),
    source(
      "function first() {",
      "  class Job {",
      "    step() {}",
      "  }",
      "}",
      "function second() {",
      "  class Job {",
      "    run() {",
      "      this.step();",
      "    }",
      "    step() {}",
      "  }",
      "}",
    ),
    source(
      "function make() {",
      "  class View {",
      "    update() {",
      "      make();",
      "    }",
      "  }",
      "  return new View();",
      "}",
    ),
    source(
      "class Job {",
      "  static step() {}",
      "  run() {",
      "    this.step();",
      "  }",
      "  step() {}",
      "}",
    ),
    source(
      "class Job {",
      "  step() {}",
      "  run() {",
      "    return class {",
      "      run() {",
      "        this.step();",
      "      }",
      "      step() {}",
      "    };",
      "  }",
      "}",
    ),
    source(
      "let handler = () => 1;",
      "function configure() {",
      "  handler = () => 2;",
      "}",
    ),
  ],
  invalid: [
    {
      code: source(
        "function helper() {}",
        "function main() {",
        "  helper();",
        "}",
      ),
      errors: [
        {
          message: "function `helper` should be below its last caller `main`",
          line: 1,
        },
      ],
    },
    {
      code: source(
        "export const helper = () => 1;",
        "export default function main() {",
        "  return [1].map(() => helper());",
        "}",
      ),
      errors: [
        {
          message: "function `helper` should be below its last caller `main`",
          line: 1,
        },
      ],
    },
    {
      code: source(
        "function first() {",
        "  helper();",
        "}",
        "function helper() {}",
        "function last() {",
        "  helper();",
        "}",
      ),
      errors: [
        {
          message: "function `helper` should be below its last caller `last`",
          line: 4,
        },
      ],
    },
    {
      code: source(
        "function helper() {}",
        "class Job {",
        "  run() {",
        "    helper();",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `helper` should be below its last caller `Job.run`",
          line: 1,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        "  #step() {}",
        "  stop = () => {};",
        "  run() {",
        "    this.#step();",
        "    this.stop();",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.#step` should be below its last caller `Job.run`",
          line: 2,
        },
        {
          message:
            "function `Job.stop` should be below its last caller `Job.run`",
          line: 3,
        },
      ],
    },
    {
      code: source(
        "const helper = (() => 1) satisfies () => number;",
        "function main() {",
        "  return helper();",
        "}",
      ),
      errors: [
        {
          message: "function `helper` should be below its last caller `main`",
          line: 1,
        },
      ],
    },
    {
      code: source(
        "function helper() {}",
        "function a() {",
        "  helper();",
        "}",
        "function b() {",
        "  helper();",
        "}",
      ),
      errors: [
        {
          message: "function `helper` should be below its last caller `b`",
          line: 1,
        },
      ],
    },
    {
      code: source(
        "function a() {",
        "  b();",
        "}",
        "function b() {",
        "  a();",
        "}",
        "function c() {",
        "  a();",
        "}",
      ),
      errors: [
        {
          message: "function `a` should be below its last caller `c`",
          line: 1,
        },
      ],
    },
    {
      code: source(
        "class Box {",
        "  set value(v: number) {}",
        "  get value() {",
        "    return 1;",
        "  }",
        "  run() {",
        "    return this.value;",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Box.value` should be below its last caller `Box.run`",
          line: 2,
        },
        {
          message:
            "function `Box.value` should be below its last caller `Box.run`",
          line: 3,
        },
      ],
    },
  ],
});
