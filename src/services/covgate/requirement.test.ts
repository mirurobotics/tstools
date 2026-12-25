import { describe, expect, it } from "vitest";

import type { CovgateConfig } from "./config.js";
import { requirementOf } from "./requirement.js";

const CONFIG: CovgateConfig = {
  minCoverage: 85,
  exempt: new Map([["src/generated", "generated code"]]),
  belowMin: new Set(["src/commands"]),
};

describe("requirementOf", () => {
  it("should default to the config's minimum", () => {
    expect(requirementOf("src/rules", CONFIG, undefined)).toEqual({
      kind: "default",
      percent: 85,
    });
  });

  it.each([
    ["85", 85],
    ["92.5\n", 92.5],
    ["100\nextra\nlines\n", 100],
  ])("should raise the minimum with .covgate %j", (text, percent) => {
    expect(requirementOf("src/rules", CONFIG, text)).toEqual({
      kind: "raised",
      percent,
    });
  });

  it.each([
    ["0\n", 0],
    ["84.9\n", 84.9],
  ])("should hold a listed folder to .covgate %j", (text, percent) => {
    expect(requirementOf("src/commands", CONFIG, text)).toEqual({
      kind: "belowMin",
      percent,
    });
  });

  it("should exempt a folder with a reason", () => {
    expect(requirementOf("src/generated", CONFIG, undefined)).toEqual({
      kind: "exempt",
      reason: "generated code",
    });
  });

  it.each([
    ["src/rules", "84.9\n"],
    ["src/rules", "100.1\n"],
    ["src/rules", ""],
    ["src/rules", "high\n"],
    ["src/generated", "90\n"],
    ["src/commands", undefined],
    ["src/commands", ""],
    ["src/commands", "-1\n"],
    ["src/commands", "85\n"],
  ])("should be invalid for %s with .covgate %j", (folder, text) => {
    const requirement = requirementOf(folder, CONFIG, text);
    expect(requirement.kind).toBe("invalid");
  });
});
