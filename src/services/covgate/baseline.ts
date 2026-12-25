import { join } from "node:path/posix";

import { CONFIG_FILE, type CovgateConfig, parseConfig } from "./config.js";
import { readIfPresent } from "./files.js";
import { readFileAt } from "./git.js";
import { COVGATE_FILE } from "./measure.js";
import { parsePercent } from "./requirement.js";
import { fail, type FolderVerdict, type Verdict } from "./verdict.js";

export function judgeAgainstBase(
  config: CovgateConfig,
  baseRef: string,
): FolderVerdict[] {
  const baseText = readFileAt(baseRef, CONFIG_FILE);
  if (baseText === undefined) {
    return [];
  }
  const base = parseConfig(baseText);
  return [...config.belowMin].flatMap((name) => {
    const path = join(name, COVGATE_FILE);
    const score = parsePercent(readIfPresent(path) ?? "");
    const floor = base.exempt.has(name)
      ? 0
      : floorOf(readFileAt(baseRef, path), base.minCoverage);
    return score < floor ? [{ name, ...failLowered(score, floor) }] : [];
  });
}

function floorOf(covgateText: string | undefined, minCoverage: number): number {
  const percent = parsePercent(covgateText ?? "");
  return Number.isNaN(percent) ? minCoverage : Math.min(percent, minCoverage);
}

function failLowered(score: number, floor: number): Verdict {
  return fail(
    `.covgate says ${score}%, but the base commit required ${floor}%; add tests instead`,
  );
}
