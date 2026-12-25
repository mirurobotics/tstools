import { writeFileSync } from "node:fs";
import { join } from "node:path/posix";

import { writeLine } from "../../output.js";
import type { CovgateConfig } from "./config.js";
import { readIfPresent } from "./files.js";
import { percentOf } from "./folders.js";
import { type MeasuredFolder, measureFolders } from "./measure.js";
import { COVGATE_FILE, requirementOf } from "./requirement.js";
import { judgeFolder } from "./verdict.js";

export function runCovratchet(): void {
  const { config, folders } = measureFolders();
  writeLine(`Updating ${COVGATE_FILE} files (ratchet up only)...`);
  let updated = 0;
  for (const measured of folders) {
    const folder = withMinimumOnDisk(measured, config);
    if (isRaisable(folder)) {
      raiseMinimum(folder, config.minCoverage);
      updated += 1;
    } else {
      const { requirement } = folder;
      const { detail } = judgeFolder(folder, requirement, config.minCoverage);
      writeLine(`─ ${folder.name}: ${detail}`);
    }
  }
  const unchanged = folders.length - updated;
  writeLine(`Done. Updated: ${updated}, Unchanged: ${unchanged}`);
}

function withMinimumOnDisk(
  folder: MeasuredFolder,
  config: CovgateConfig,
): MeasuredFolder {
  const covgateText = readIfPresent(join(folder.name, COVGATE_FILE));
  const requirement = requirementOf(folder.name, config, covgateText);
  return { ...folder, requirement };
}

function isRaisable(folder: MeasuredFolder): boolean {
  const { requirement, unreported } = folder;
  if (requirement.kind === "exempt" || requirement.kind === "invalid") {
    return false;
  }
  return unreported.length === 0 && percentOf(folder) > requirement.percent;
}

function raiseMinimum(folder: MeasuredFolder, minCoverage: number): void {
  const { name, requirement } = folder;
  const actual = percentOf(folder);
  writeFileSync(join(name, COVGATE_FILE), `${actual}\n`);
  const icon = requirement.kind === "default" ? "🆕" : "⬆️";
  const nextStep =
    requirement.kind === "belowMin" && actual >= minCoverage
      ? "; remove it from coverage_below_min"
      : "";
  writeLine(`${icon} ${name}: ${actual}%${nextStep}`);
}
