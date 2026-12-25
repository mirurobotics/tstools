import { describe, expect, it } from "vitest";

import { parseConfig } from "./config.js";
import { CovgateError } from "./errors.js";

describe("parseConfig", () => {
  it.each([80, 100])("should accept only a min_coverage of %d", (percent) => {
    const text = JSON.stringify({ min_coverage: percent });
    expect(parseConfig(text)).toEqual({
      minCoverage: percent,
      exempt: new Map(),
      belowMin: new Map(),
    });
  });

  it("should parse both coverage maps", () => {
    const text = JSON.stringify({
      min_coverage: 85.5,
      coverage_exempt: { "src/generated": "generated code" },
      coverage_below_min: { "src/commands": 0, "src/rules": 85.4 },
    });
    expect(parseConfig(text)).toEqual({
      minCoverage: 85.5,
      exempt: new Map([["src/generated", "generated code"]]),
      belowMin: new Map([
        ["src/commands", 0],
        ["src/rules", 85.4],
      ]),
    });
  });

  it.each(["", "{", "[]", "null", "80"])("should reject text %j", (text) => {
    expect(() => parseConfig(text)).toThrow(CovgateError);
  });

  it.each([
    {},
    { min_coverage: 79.9 },
    { min_coverage: 100.1 },
    { min_coverage: "80" },
    { min_coverage: 80, unknown: true },
    { min_coverage: 80, coverage_exempt: [] },
    { min_coverage: 80, coverage_exempt: "src" },
    { min_coverage: 80, coverage_exempt: { src: " " } },
    { min_coverage: 80, coverage_exempt: { src: 1 } },
    { min_coverage: 80, coverage_below_min: { src: -0.1 } },
    { min_coverage: 80, coverage_below_min: { src: 80 } },
    { min_coverage: 80, coverage_below_min: { src: "50" } },
    {
      min_coverage: 80,
      coverage_exempt: { src: "generated code" },
      coverage_below_min: { src: 50 },
    },
  ])("should reject config %j", (config) => {
    expect(() => parseConfig(JSON.stringify(config))).toThrow(CovgateError);
  });
});
