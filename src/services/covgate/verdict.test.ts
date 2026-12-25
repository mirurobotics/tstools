import { describe, expect, it } from "vitest";

import type { Folder } from "./folders.js";
import type { Requirement } from "./requirement.js";
import { judgeFolder } from "./verdict.js";

const COVERED: Folder = { name: "src", unreported: [], covered: 9, total: 9 };
const UNREPORTED: Folder = { ...COVERED, unreported: ["src/main.ts"] };
const NO_LINES: Folder = { ...COVERED, covered: 0, total: 0 };
const EXEMPT: Requirement = { kind: "exempt", reason: "generated code" };
const INVALID: Requirement = { kind: "invalid", problem: "bad .covgate" };
const DEFAULT: Requirement = { kind: "default", percent: 80 };

describe("judgeFolder", () => {
  it.each([
    ["an exempt folder", UNREPORTED, EXEMPT, true],
    ["an invalid requirement", COVERED, INVALID, false],
    ["an unreported file", UNREPORTED, DEFAULT, false],
    ["no lines", NO_LINES, DEFAULT, true],
  ])("should judge %s", (_name, folder, requirement, passed) => {
    expect(judgeFolder(folder, requirement, 80).passed).toBe(passed);
  });

  it.each<["default" | "raised" | "belowMin", number, number, boolean]>([
    ["default", 80, 79_999, false],
    ["default", 80, 80_000, true],
    ["raised", 90, 89_990, false],
    ["raised", 90, 90_000, true],
    ["raised", 90, 90_500, true],
    ["raised", 90, 90_510, false],
    ["belowMin", 50, 49_990, false],
    ["belowMin", 50, 50_500, true],
    ["belowMin", 50, 50_510, false],
    ["belowMin", 79.8, 80_000, false],
  ])("should judge %s %d with %d of 100000", (kind, percent, hit, passed) => {
    const folder = { ...COVERED, covered: hit, total: 100_000 };
    const verdict = judgeFolder(folder, { kind, percent }, 80);
    expect(verdict.passed).toBe(passed);
  });

  it("should suggest a .covgate within the tolerance", () => {
    const folder = { ...COVERED, covered: 90_510, total: 100_000 };
    const verdict = judgeFolder(folder, { kind: "raised", percent: 90 }, 80);
    expect(verdict.detail).toContain("update .covgate to >= 90.01");
  });
});
