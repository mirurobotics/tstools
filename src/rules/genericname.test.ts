import { Linter, RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

import { genericname } from "./genericname.js";
import { miruConfig } from "./plugin.js";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});

const CODE = "run();";

function valid(filename: string): RuleTester.ValidTestCase {
  return { code: CODE, filename };
}

function invalid(
  filename: string,
  ...names: string[]
): RuleTester.InvalidTestCase {
  return {
    code: CODE,
    filename,
    errors: names.map((name) => ({
      messageId: "generic",
      data: { name },
      line: 1,
      column: 1,
    })),
  };
}

ruleTester.run("genericname", genericname, {
  valid: [
    valid("src/retry.ts"),
    valid("src/lib/shared.ts"),
    valid("src/dateutils.ts"),
    valid("src/date-utils.ts"),
    valid("src/commonjs.ts"),
    valid("src/test-helpers/server.ts"),
    valid("src/date.utils.ts"),
    valid("src/utils.d/date.ts"),
  ],
  invalid: [
    invalid("util.ts", "util"),
    invalid("src/utils.ts", "utils"),
    invalid("src/helper.tsx", "helper"),
    invalid("src/helpers.js", "helpers"),
    invalid("src/common.mjs", "common"),
    invalid("src/misc.cjs", "misc"),
    invalid("src/Utils.ts", "Utils"),
    invalid("src/utils.test.ts", "utils"),
    invalid("utils/date.ts", "utils"),
    invalid("src/COMMON/date.ts", "COMMON"),
    invalid("tests/helpers/server.ts", "helpers"),
    invalid("common/src/utils/helpers.ts", "common", "utils", "helpers"),
  ],
});

describe("genericname lint cwd", () => {
  const cwd = "/srv/utils/repo";
  const linter = new Linter({ cwd });
  const config: Linter.Config[] = [
    { files: ["**/*.ts"], languageOptions: { parser: tseslint.parser } },
    ...miruConfig,
  ];

  it.each([
    { file: "src/date.ts", ruleIds: [] },
    { file: "src/utils/date.ts", ruleIds: ["miru/genericname"] },
  ])("should ignore the segments of the cwd for $file", ({ file, ruleIds }) => {
    const messages = linter.verify(CODE, config, `${cwd}/${file}`);
    expect(messages.map((message) => message.ruleId)).toEqual(ruleIds);
  });
});
