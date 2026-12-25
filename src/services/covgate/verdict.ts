import type { Folder } from "./folders.js";
import { REPORT_FILE } from "./report.js";
import type { Requirement } from "./requirement.js";

const TIGHTNESS_TOLERANCE = 0.5;

export interface Verdict {
  readonly passed: boolean;
  readonly detail: string;
}

export interface FolderVerdict extends Verdict {
  readonly name: string;
}

type Minimum = Extract<Requirement, { percent: number }>;

export function judgeFolder(
  folder: Folder,
  requirement: Requirement,
  minCoverage: number,
): Verdict {
  if (requirement.kind === "exempt") {
    return pass(`exempt (${requirement.reason})`);
  }
  if (requirement.kind === "invalid") {
    return fail(requirement.problem);
  }
  if (folder.unreported.length > 0) {
    const files = folder.unreported.join(", ");
    return fail(
      `not in ${REPORT_FILE}: ${files}; include them in coverage or add the folder to coverage_exempt`,
    );
  }
  if (folder.total === 0) {
    return pass("no lines to cover");
  }
  const actual = Math.floor((folder.covered * 10000) / folder.total) / 100;
  return judgeScore(actual, requirement, minCoverage);
}

function judgeScore(
  actual: number,
  { kind, percent }: Minimum,
  minCoverage: number,
): Verdict {
  if (kind === "belowMin" && actual >= minCoverage) {
    return fail(
      `${actual}% (meets the ${minCoverage}% minimum; remove it from coverage_below_min)`,
    );
  }
  if (actual < percent) {
    return fail(`${actual}% (requires ${percent}%; add tests)`);
  }
  const gap = toHundredths(actual - percent);
  if (kind === "default" || gap <= TIGHTNESS_TOLERANCE) {
    return pass(`${actual}% (requires ${percent}%)`);
  }
  const atLeast = toHundredths(actual - TIGHTNESS_TOLERANCE);
  const source = kind === "raised" ? ".covgate" : "coverage_below_min";
  return fail(
    `${actual}% (requires ${percent}%; loose: required lags actual by ${gap}pp; update ${source} to >= ${atLeast})`,
  );
}

function toHundredths(percent: number): number {
  return Math.round(percent * 100) / 100;
}

function pass(detail: string): Verdict {
  return { passed: true, detail };
}

export function fail(detail: string): Verdict {
  return { passed: false, detail };
}
