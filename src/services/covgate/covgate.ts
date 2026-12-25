import { basename, dirname, join } from "node:path/posix";

import { CONFIG_FILE, parseConfig } from "./config.js";
import { CovgateError } from "./errors.js";
import { readIfPresent, readRequired } from "./files.js";
import { collectFolders, type Folder } from "./folders.js";
import { listTrackedFiles } from "./git.js";
import { parseReport, REPORT_FILE } from "./report.js";
import { requirementOf } from "./requirement.js";
import { fail, type FolderVerdict, judgeFolder } from "./verdict.js";

export function runCovgate(): void {
  const { minCoverage } = parseConfig(
    readRequired(CONFIG_FILE, "add one that sets min_coverage"),
  );
  const report = parseReport(
    readRequired(REPORT_FILE, "run the tests with an lcov coverage reporter"),
  );
  const trackedFiles = listTrackedFiles();
  const folders = collectFolders(trackedFiles, report);
  const covgateFolders = findCovgateFolders(trackedFiles);
  write(`Checking folder coverage (minimum: ${minCoverage}%)...`);
  reportVerdicts([
    ...folders.map((folder) => judge(folder, minCoverage, covgateFolders)),
    ...judgeStaleFolders(folders, covgateFolders),
  ]);
}

function findCovgateFolders(trackedFiles: string[]): Set<string> {
  const covgates = trackedFiles.filter((path) => basename(path) === ".covgate");
  return new Set(covgates.map((path) => dirname(path)));
}

function judge(
  folder: Folder,
  minCoverage: number,
  covgateFolders: ReadonlySet<string>,
): FolderVerdict {
  const { name } = folder;
  const covgateText = covgateFolders.has(name)
    ? readIfPresent(join(name, ".covgate"))
    : undefined;
  const requirement = requirementOf(minCoverage, covgateText);
  return { name, ...judgeFolder(folder, requirement) };
}

function judgeStaleFolders(
  folders: Folder[],
  covgateFolders: ReadonlySet<string>,
): FolderVerdict[] {
  const names = new Set(folders.map(({ name }) => name));
  return [...covgateFolders]
    .filter((name) => !names.has(name))
    .map((name) => ({ name, ...fail("no source files; remove its .covgate") }));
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
