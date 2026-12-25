import { basename, dirname } from "node:path/posix";

import { judgeAgainstBase } from "./baseline.js";
import type { CovgateConfig } from "./config.js";
import { CovgateError } from "./errors.js";
import type { Folder } from "./folders.js";
import { COVGATE_FILE, measureFolders } from "./measure.js";
import { writeLine } from "./output.js";
import { fail, type FolderVerdict, judgeFolder } from "./verdict.js";

export function runCovgate(baseRef?: string): void {
  const { config, trackedFiles, folders } = measureFolders();
  writeLine(`Checking folder coverage (minimum: ${config.minCoverage}%)...`);
  reportVerdicts([
    ...folders.map((folder) => ({
      name: folder.name,
      ...judgeFolder(folder, folder.requirement, config.minCoverage),
    })),
    ...judgeStaleFolders(config, folders, trackedFiles),
    ...(baseRef ? judgeAgainstBase(config, baseRef) : []),
  ]);
}

function judgeStaleFolders(
  config: CovgateConfig,
  folders: Folder[],
  trackedFiles: string[],
): FolderVerdict[] {
  const names = new Set(folders.map(({ name }) => name));
  const raised = trackedFiles
    .filter((path) => basename(path) === COVGATE_FILE)
    .map((path) => dirname(path));
  const keys = new Set([
    ...config.exempt.keys(),
    ...config.belowMin,
    ...raised,
  ]);
  return [...keys]
    .filter((name) => !names.has(name))
    .map((name) => ({
      name,
      ...fail("no source files; remove its minimum or exemption"),
    }));
}

function reportVerdicts(verdicts: FolderVerdict[]): void {
  for (const { name, passed, detail } of verdicts) {
    writeLine(`${passed ? "✅" : "❌"} ${name}: ${detail}`);
  }
  const failures = verdicts.filter(({ passed }) => !passed);
  if (failures.length > 0) {
    const names = failures.map(({ name }) => name).join(", ");
    throw new CovgateError(`covgate failed: ${names}`);
  }
  writeLine("All folders meet their minimum coverage");
}
