import { CovgateError } from "./errors.js";

export const CONFIG_FILE = "tstools.json";
const LOWEST_MIN_COVERAGE = 80;
const KEYS = new Set(["min_coverage", "coverage_exempt", "coverage_below_min"]);

export interface CovgateConfig {
  readonly minCoverage: number;
  readonly exempt: ReadonlyMap<string, string>;
  readonly belowMin: ReadonlyMap<string, number>;
}

export function parseConfig(text: string): CovgateConfig {
  const fields = parseObject("the config", parseJson(text));
  const unknownKey = [...fields.keys()].find((key) => !KEYS.has(key));
  if (unknownKey !== undefined) {
    throw configError(`unknown key ${unknownKey}`);
  }
  const minCoverage = fields.get("min_coverage");
  if (!isPercent(minCoverage, LOWEST_MIN_COVERAGE)) {
    throw configError(`min_coverage must be ${LOWEST_MIN_COVERAGE} to 100`);
  }
  const exempt = parseMap(fields, "coverage_exempt", isReason, "a reason");
  const belowMin = parseMap(
    fields,
    "coverage_below_min",
    (value): value is number => isPercent(value) && value < minCoverage,
    "a number from 0 to just under min_coverage",
  );
  const repeated = [...exempt.keys()].find((name) => belowMin.has(name));
  if (repeated !== undefined) {
    throw configError(`${repeated} is in both coverage maps; keep one`);
  }
  return { minCoverage, exempt, belowMin };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new CovgateError(`${CONFIG_FILE}: ${String(err)}`, { cause: err });
  }
}

function parseMap<Value>(
  fields: Map<string, unknown>,
  key: string,
  isValue: (value: unknown) => value is Value,
  expected: string,
): Map<string, Value> {
  const entries = new Map<string, Value>();
  for (const [name, value] of parseObject(key, fields.get(key))) {
    if (!isValue(value)) {
      throw configError(`${key}: ${name} needs ${expected}`);
    }
    entries.set(name, value);
  }
  return entries;
}

function parseObject(name: string, value: unknown = {}): Map<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw configError(`${name} must be a JSON object`);
  }
  return new Map(Object.entries(value));
}

function configError(message: string): CovgateError {
  return new CovgateError(`${CONFIG_FILE}: ${message}`);
}

function isReason(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

export function isPercent(value: unknown, lowest = 0): value is number {
  return typeof value === "number" && value >= lowest && value <= 100;
}
