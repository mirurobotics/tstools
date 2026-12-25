import { describe, expect, it } from "vitest";

import { parseConfig } from "./config.js";
import { CovgateError } from "./errors.js";

describe("parseConfig", () => {
  it.each([80, 85.5, 100])("should accept a min_coverage of %d", (percent) => {
    const text = JSON.stringify({ min_coverage: percent });
    expect(parseConfig(text)).toEqual({ minCoverage: percent });
  });

  it("should default to a min_coverage of 80", () => {
    expect(parseConfig("{}")).toEqual({ minCoverage: 80 });
  });

  it.each(["", "{", "[]", "null", "80"])("should reject text %j", (text) => {
    expect(() => parseConfig(text)).toThrow(CovgateError);
  });

  it.each([
    { min_coverage: null },
    { min_coverage: 79.9 },
    { min_coverage: 100.1 },
    { min_coverage: "80" },
    { min_coverage: 80, unknown: true },
  ])("should reject config %j", (config) => {
    expect(() => parseConfig(JSON.stringify(config))).toThrow(CovgateError);
  });
});
