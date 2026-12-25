import { writeFileSync } from "node:fs";
import { join } from "node:path/posix";

import { writeLine } from "../../output.js";
import { percentOf } from "./folders.js";
import { type MeasuredFolder, measureFolders } from "./measure.js";
import { COVGATE_FILE } from "./requirement.js";
import { judgeFolder } from "./verdict.js";

export function runCovratchet(): void {
  const { config, folders } = measureFolders();
  writeLine(`Updating ${COVGATE_FILE} files (ratchet up only)...`);
  const raisable = folders.filter(isRaisable);
  for (const folder of folders) {
    if (raisable.includes(folder)) {
      raiseMinimum(folder);
    } else {
      const { requirement } = folder;
      const { detail } = judgeFolder(folder, requirement, config.minCoverage);
      writeLine(`─ ${folder.name}: ${detail}`);
    }
  }
  const unchanged = folders.length - raisable.length;
  writeLine(`Done. Updated: ${raisable.length}, Unchanged: ${unchanged}`);
}

function isRaisable(folder: MeasuredFolder): boolean {
  const { requirement, unreported } = folder;
  if (requirement.kind === "exempt" || requirement.kind === "invalid") {
    return false;
  }
  return unreported.length === 0 && percentOf(folder) > requirement.percent;
}

function raiseMinimum(folder: MeasuredFolder): void {
  const actual = percentOf(folder);
  writeFileSync(join(folder.name, COVGATE_FILE), `${actual}\n`);
  const icon = folder.requirement.kind === "default" ? "🆕" : "⬆️";
  writeLine(`${icon} ${folder.name}: ${actual}%`);
}
