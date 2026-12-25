import { CONFIG_FILE, type CovgateConfig, parseConfig } from "./config.js";
import { readFileAt } from "./git.js";
import { fail, type FolderVerdict } from "./verdict.js";

export function judgeAgainstBase(
  config: CovgateConfig,
  baseRef: string,
): FolderVerdict[] {
  const baseText = readFileAt(baseRef, CONFIG_FILE);
  if (baseText === undefined) {
    return [];
  }
  const base = parseConfig(baseText);
  return [...config.belowMin]
    .map(([name, score]) => ({ name, score, floor: floorOf(name, base) }))
    .filter(({ score, floor }) => score < floor)
    .map(({ name, score, floor }) => ({
      name,
      ...fail(
        `coverage_below_min lists ${score}%, but ${baseRef} required ${floor}%; add tests instead`,
      ),
    }));
}

function floorOf(folder: string, base: CovgateConfig): number {
  if (base.exempt.has(folder)) {
    return 0;
  }
  return base.belowMin.get(folder) ?? base.minCoverage;
}
