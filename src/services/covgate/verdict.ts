import { type CovgateConfig, isPercent } from "./config.js";
import type { Folder } from "./folders.js";
import { REPORT_FILE } from "./report.js";

const TIGHTNESS_TOLERANCE = 0.5;

export interface Verdict {
  readonly passed: boolean;
  readonly detail: string;
}

export function judgeFolder(folder: Folder, config: CovgateConfig): Verdict {
  const { name, raisedMinimum, unreported } = folder;
  const reason = config.exempt.get(name);
  if (reason !== undefined) {
    return pass(`exempt (${reason})`);
  }
  if (raisedMinimum !== undefined && config.belowMin.has(name)) {
    return fail("has a .covgate and a coverage_below_min entry; remove one");
  }
  if (!isPercent(raisedMinimum ?? 100, config.minCoverage)) {
    return fail(`set .covgate to a number from ${config.minCoverage} to 100`);
  }
  if (unreported.length > 0) {
    const files = unreported.join(", ");
    return fail(
      `not in ${REPORT_FILE}: ${files}; include them in coverage or add the folder to coverage_exempt`,
    );
  }
  return folder.total === 0
    ? pass("no lines to cover")
    : judgeScore(folder, config);
}

function judgeScore(folder: Folder, config: CovgateConfig): Verdict {
  const actual = Math.floor((folder.covered * 10000) / folder.total) / 100;
  const recorded = config.belowMin.get(folder.name);
  if (recorded !== undefined && actual >= config.minCoverage) {
    return fail(
      `${actual}% (meets the ${config.minCoverage}% minimum; remove it from coverage_below_min)`,
    );
  }
  const pinned = folder.raisedMinimum ?? recorded;
  const required = pinned ?? config.minCoverage;
  if (actual < required) {
    return fail(`${actual}% (requires ${required}%; add tests)`);
  }
  const gap = toHundredths(actual - required);
  if (pinned === undefined || gap <= TIGHTNESS_TOLERANCE) {
    return pass(`${actual}% (requires ${required}%)`);
  }
  const source = recorded === undefined ? ".covgate" : "coverage_below_min";
  const atLeast = toHundredths(actual - TIGHTNESS_TOLERANCE);
  return fail(
    `${actual}% (requires ${required}%; loose: required lags actual by ${gap}pp; update ${source} to >= ${atLeast})`,
  );
}

function toHundredths(percent: number): number {
  return Math.round(percent * 100) / 100;
}

function pass(detail: string): Verdict {
  return { passed: true, detail };
}

function fail(detail: string): Verdict {
  return { passed: false, detail };
}
