import { describe, expect, it } from "vitest";

import { requirementOf } from "./requirement.js";

describe("requirementOf", () => {
  it("should default to the config's minimum", () => {
    expect(requirementOf(85, undefined)).toEqual({
      kind: "default",
      percent: 85,
    });
  });

  it.each([
    ["85", 85],
    ["92.5\n", 92.5],
    ["100\nextra\nlines\n", 100],
  ])("should raise the minimum with .covgate %j", (text, percent) => {
    expect(requirementOf(85, text)).toEqual({ kind: "raised", percent });
  });

  it.each(["84.9\n", "100.1\n", "", "\n", "high\n"])(
    "should be invalid for .covgate %j",
    (text) => {
      expect(requirementOf(85, text)).toEqual({
        kind: "invalid",
        problem: "set .covgate to a number from 85 to 100",
      });
    },
  );
});
