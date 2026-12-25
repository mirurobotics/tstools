import { CovgateError } from "./errors.js";

export const CONFIG_FILE = "tstools.json";
const LOWEST_MIN_COVERAGE = 80;
const KEYS = new Set(["min_coverage", "coverage_exempt", "coverage_below_min"]);

export interface CovgateConfig {
  readonly minCoverage: number;
  readonly exempt: ReadonlyMap<string, string>;
  readonly belowMin: ReadonlySet<string>;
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
  const exempt = parseExempt(fields.get("coverage_exempt"));
  const belowMin = parseBelowMin(fields.get("coverage_below_min"));
  const repeated = [...exempt.keys()].find((name) => belowMin.has(name));
  if (repeated !== undefined) {
    throw configError(`${repeated} is in two coverage keys; keep one`);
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

function parseExempt(value: unknown): Map<string, string> {
  const exempt = new Map<string, string>();
  for (const [name, reason] of parseObject("coverage_exempt", value)) {
    if (!isNonBlank(reason)) {
      throw configError(`coverage_exempt: ${name} needs a reason`);
    }
    exempt.set(name, reason);
  }
  return exempt;
}

function parseBelowMin(value: unknown = []): Set<string> {
  if (!Array.isArray(value) || !value.every(isNonBlank)) {
    throw configError("coverage_below_min must be a list of folder names");
  }
  return new Set(value);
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

function isNonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

export function isPercent(value: unknown, lowest = 0): value is number {
  return typeof value === "number" && value >= lowest && value <= 100;
}
