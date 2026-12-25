import { writeFileSync } from "node:fs";
import { join } from "node:path/posix";

import { writeLine } from "../../output.js";
import { percentOf } from "./folders.js";
import { type MeasuredFolder, measureFolders } from "./measure.js";
import { COVGATE_FILE } from "./requirement.js";
import { judgeFolder } from "./verdict.js";

export function runCovratchet(): void {
  const { folders } = measureFolders();
  writeLine(`Updating ${COVGATE_FILE} files (ratchet up only)...`);
  let updated = 0;
  for (const folder of folders) {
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
