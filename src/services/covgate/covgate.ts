import { basename, dirname, join } from "node:path/posix";

import { judgeAgainstBase } from "./baseline.js";
import { CONFIG_FILE, type CovgateConfig, parseConfig } from "./config.js";
import { CovgateError } from "./errors.js";
import { readIfPresent, readRequired } from "./files.js";
import { collectFolders, type Folder } from "./folders.js";
import { listTrackedFiles } from "./git.js";
import { parseReport, REPORT_FILE } from "./report.js";
import { requirementOf } from "./requirement.js";
import { fail, type FolderVerdict, judgeFolder } from "./verdict.js";

export function runCovgate(baseRef?: string): void {
  const config = parseConfig(
    readRequired(CONFIG_FILE, "add one that sets min_coverage"),
  );
  const report = parseReport(
    readRequired(REPORT_FILE, "run the tests with an lcov coverage reporter"),
  );
  const trackedFiles = listTrackedFiles();
  const folders = collectFolders(trackedFiles, report);
  const covgateFolders = findCovgateFolders(trackedFiles);
  write(`Checking folder coverage (minimum: ${config.minCoverage}%)...`);
  reportVerdicts([
    ...folders.map((folder) => judge(folder, config, covgateFolders)),
    ...judgeStaleFolders(config, folders, covgateFolders),
    ...(baseRef ? judgeAgainstBase(config, baseRef) : []),
  ]);
}

function findCovgateFolders(trackedFiles: string[]): Set<string> {
  const covgates = trackedFiles.filter((path) => basename(path) === ".covgate");
  return new Set(covgates.map((path) => dirname(path)));
}

function judge(
  folder: Folder,
  config: CovgateConfig,
  covgateFolders: Set<string>,
): FolderVerdict {
  const { name } = folder;
  const covgateText = covgateFolders.has(name)
    ? readIfPresent(join(name, ".covgate"))
    : undefined;
  const requirement = requirementOf(name, config, covgateText);
  return { name, ...judgeFolder(folder, requirement, config.minCoverage) };
}

function judgeStaleFolders(
  config: CovgateConfig,
  folders: Folder[],
  covgateFolders: Set<string>,
): FolderVerdict[] {
  const names = new Set(folders.map(({ name }) => name));
  const keys = new Set([
    ...config.exempt.keys(),
    ...config.belowMin,
    ...covgateFolders,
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
    write(`${passed ? "✅" : "❌"} ${name}: ${detail}`);
  }
  const failures = verdicts.filter(({ passed }) => !passed);
  if (failures.length > 0) {
    const names = failures.map(({ name }) => name).join(", ");
    throw new CovgateError(`covgate failed: ${names}`);
  }
  write("All folders meet their minimum coverage");
}

function write(message: string): void {
  process.stdout.write(`${message}\n`);
}
