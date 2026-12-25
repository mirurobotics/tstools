import { writeFileSync } from "node:fs";
import { join } from "node:path/posix";

import { writeLine } from "../../output.js";
import { readIfPresent } from "./files.js";
import { percentOf } from "./folders.js";
import { type MeasuredFolder, measureFolders } from "./measure.js";
import { COVGATE_FILE, requirementOf } from "./requirement.js";
import { judgeFolder } from "./verdict.js";

export function runCovratchet(): void {
  const { minCoverage, folders } = measureFolders();
  writeLine(`Updating ${COVGATE_FILE} files (ratchet up only)...`);
  let updated = 0;
  for (const measured of folders) {
    const folder = withMinimumOnDisk(measured, minCoverage);
    if (isRaisable(folder)) {
      raiseMinimum(folder);
      updated += 1;
    } else {
      const { detail } = judgeFolder(folder, folder.requirement);
      writeLine(`─ ${folder.name}: ${detail}`);
    }
  }
  const unchanged = folders.length - updated;
  writeLine(`Done. Updated: ${updated}, Unchanged: ${unchanged}`);
}

function withMinimumOnDisk(
  folder: MeasuredFolder,
  minCoverage: number,
): MeasuredFolder {
  const covgateText = readIfPresent(join(folder.name, COVGATE_FILE));
  return { ...folder, requirement: requirementOf(minCoverage, covgateText) };
}

function isRaisable(folder: MeasuredFolder): boolean {
  const { requirement, unreported } = folder;
  if (requirement.kind === "invalid" || unreported.length > 0) {
    return false;
  }
  return percentOf(folder) > requirement.percent;
}

function raiseMinimum(folder: MeasuredFolder): void {
  const { name, requirement } = folder;
  const actual = percentOf(folder);
  writeFileSync(join(name, COVGATE_FILE), `${actual}\n`);
  const icon = requirement.kind === "default" ? "🆕" : "⬆️";
  writeLine(`${icon} ${name}: ${actual}%`);
}
