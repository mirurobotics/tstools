import { describe, expect, it } from "vitest";

import type { CovgateConfig } from "./config.js";
import { requirementOf } from "./requirement.js";

const CONFIG: CovgateConfig = {
  minCoverage: 85,
  exempt: new Map([["src/generated", "generated code"]]),
  belowMin: new Map([["src/commands", 40]]),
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

  it("should use the recorded percent of a folder below the minimum", () => {
    expect(requirementOf("src/commands", CONFIG, undefined)).toEqual({
      kind: "belowMin",
      percent: 40,
    });
  });

  it.each([undefined, "90\n"])("should exempt with .covgate %j", (text) => {
    expect(requirementOf("src/generated", CONFIG, text)).toEqual({
      kind: "exempt",
      reason: "generated code",
    });
  });

  it.each([
    ["src/rules", "84.9\n"],
    ["src/rules", "100.1\n"],
    ["src/rules", ""],
    ["src/rules", "high\n"],
    ["src/commands", "90\n"],
  ])("should be invalid for %s with .covgate %j", (folder, text) => {
    const requirement = requirementOf(folder, CONFIG, text);
    expect(requirement.kind).toBe("invalid");
  });
});
