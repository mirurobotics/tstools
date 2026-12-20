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
      "class Job {",
      "  step() {}",
      "  run() {",
      "    class Inner {",
      "      value = this.step();",
      "    }",
      "  }",
      "}",
    ),
    source(
      "class Job {",
      "  handler = () => 1;",
      "  configure() {",
      "    this.handler = () => 2;",
      "    [this.handler] = [() => 3];",
      "    ({ value: this.handler } = { value: () => 4 });",
      "    for (this.handler of [() => 5]);",
      "    [this.handler = () => 6] = [];",
      "    [...this.handler] = [];",
      "    for (this.handler in {});",
      "    this.handler! = () => 7;",
      "    (this.handler as () => number) = () => 8;",
      "    (<() => number>this.handler) = () => 9;",
      "    (this.handler satisfies () => number) = () => 10;",
      "    delete this.handler;",
      "  }",
      "}",
    ),
    source(
      "class Box {",
      "  constructor() {}",
      "  set value(v: number) {}",
      "  get value() {",
      "    return 1;",
      "  }",
      "  run() {",
      "    this.value = this.value + 1;",
      "    return this.constructor;",
      "  }",
      "}",
    ),
  ],
  invalid: [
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
        "class Job {",
        "  handler = () => {};",
        "  run() {",
        "    (this.handler ??= () => {})();",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.handler` should be below its last caller `Job.run`",
          line: 2,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        '  "step"() {}',
        "  run() {",
        "    this.step();",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.step` should be below its last caller `Job.run`",
          line: 2,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        "  step() {}",
        "  handle = () => {",
        "    this.step();",
        "  };",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.step` should be below its last caller `Job.handle`",
          line: 2,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        "  step() {}",
        "  run(items: number[]) {",
        "    items.forEach(() => this.step());",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.step` should be below its last caller `Job.run`",
          line: 2,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        "  static step() {}",
        "  static run() {",
        "    this.step();",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.step` should be below its last caller `Job.run`",
          line: 2,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        "  step() {}",
        "  handle = (() => {",
        "    this.step();",
        "  }) satisfies () => void;",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.step` should be below its last caller `Job.handle`",
          line: 2,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        "  step() {}",
        "  items = () => [];",
        "  run() {",
        "    let next;",
        "    next = this.step;",
        "    for (const item of this.items);",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.step` should be below its last caller `Job.run`",
          line: 2,
        },
        {
          message:
            "function `Job.items` should be below its last caller `Job.run`",
          line: 3,
        },
      ],
    },
    {
      code: source(
        "class Job {",
        "  step() {}",
        "  stop() {}",
        "  run() {",
        "    this.step!();",
        "    return typeof this.stop;",
        "  }",
        "}",
      ),
      errors: [
        {
          message:
            "function `Job.step` should be below its last caller `Job.run`",
          line: 2,
        },
        {
          message:
            "function `Job.stop` should be below its last caller `Job.run`",
          line: 3,
        },
      ],
    },
  ],
});
