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
    ["src/rules", "84.9\n", "from 85 to 100"],
    ["src/rules", "100.1\n", "from 85 to 100"],
    ["src/rules", "", "from 85 to 100"],
    ["src/rules", "high\n", "from 85 to 100"],
    ["src/generated", "90\n", "remove its .covgate"],
    ["src/commands", undefined, "git add a .covgate"],
    ["src/commands", "", "from 0 to 100"],
    ["src/commands", "\n", "from 0 to 100"],
    ["src/commands", "-1\n", "from 0 to 100"],
    ["src/commands", "85\n", "remove the folder"],
  ])("should be invalid for %s with .covgate %j", (folder, text, problem) => {
    expect(requirementOf(folder, CONFIG, text)).toEqual({
      kind: "invalid",
      problem: expect.stringContaining(problem),
    });
  });
});
