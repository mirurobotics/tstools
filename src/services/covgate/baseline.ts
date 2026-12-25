import { join } from "node:path/posix";

import { CONFIG_FILE, type CovgateConfig, parseConfig } from "./config.js";
import { CovgateError } from "./errors.js";
import { readFileAt } from "./git.js";
import { COVGATE_FILE } from "./measure.js";
import { parsePercent } from "./requirement.js";

export function readBaseFloors(
  names: ReadonlySet<string>,
  baseRef: string,
): Map<string, number> {
  const baseText = readFileAt(baseRef, CONFIG_FILE);
  if (baseText === undefined) {
    return new Map();
  }
  const base = parseBaseConfig(baseText, baseRef);
  const floors = [...names].map((name): [string, number] => {
    const covgateText = readFileAt(baseRef, join(name, COVGATE_FILE));
    const floor = floorOf(covgateText, base.minCoverage);
    return [name, base.exempt.has(name) ? 0 : floor];
  });
  return new Map(floors);
}

function parseBaseConfig(text: string, baseRef: string): CovgateConfig {
  try {
    return parseConfig(text);
  } catch (err) {
    throw new CovgateError(`base commit ${baseRef}: ${String(err)}`, {
      cause: err,
    });
  }
}

function floorOf(covgateText: string | undefined, minCoverage: number): number {
  const percent = parsePercent(covgateText ?? "");
  return Number.isNaN(percent) ? minCoverage : Math.min(percent, minCoverage);
}
