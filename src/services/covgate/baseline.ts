import { join } from "node:path/posix";

import { CONFIG_FILE, parseConfig } from "./config.js";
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
  const base = parseConfig(baseText);
  const floors = [...names].map((name): [string, number] => {
    const covgateText = readFileAt(baseRef, join(name, COVGATE_FILE));
    const floor = floorOf(covgateText, base.minCoverage);
    return [name, base.exempt.has(name) ? 0 : floor];
  });
  return new Map(floors);
}

function floorOf(covgateText: string | undefined, minCoverage: number): number {
  const percent = parsePercent(covgateText ?? "");
  return Number.isNaN(percent) ? minCoverage : Math.min(percent, minCoverage);
}
