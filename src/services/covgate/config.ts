import { CovgateError } from "./errors.js";

export const CONFIG_FILE = "tstools.json";
const LOWEST_MIN_COVERAGE = 80;

export interface CovgateConfig {
  readonly minCoverage: number;
}

export function parseConfig(text: string): CovgateConfig {
  const fields = parseObject(parseJson(text));
  const unknownKey = [...fields.keys()].find((key) => key !== "min_coverage");
  if (unknownKey !== undefined) {
    throw configError(`unknown key ${unknownKey}`);
  }
  const minCoverage = fields.has("min_coverage")
    ? fields.get("min_coverage")
    : LOWEST_MIN_COVERAGE;
  if (!isPercent(minCoverage, LOWEST_MIN_COVERAGE)) {
    throw configError(`min_coverage must be ${LOWEST_MIN_COVERAGE} to 100`);
  }
  return { minCoverage };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new CovgateError(`${CONFIG_FILE}: ${String(err)}`, { cause: err });
  }
}

function parseObject(value: unknown): Map<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw configError("the config must be a JSON object");
  }
  return new Map(Object.entries(value));
}

function configError(message: string): CovgateError {
  return new CovgateError(`${CONFIG_FILE}: ${message}`);
}

export function isPercent(value: unknown, lowest: number): value is number {
  return typeof value === "number" && value >= lowest && value <= 100;
}
