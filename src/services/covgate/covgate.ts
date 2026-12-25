import { join } from "node:path/posix";

import { judgeAgainstBase } from "./baseline.js";
import { CONFIG_FILE, type CovgateConfig, parseConfig } from "./config.js";
import { CovgateError } from "./errors.js";
import { readIfPresent, readRequired } from "./files.js";
import { collectFolders, type Folder } from "./folders.js";
import { listTrackedFiles } from "./git.js";
import { parseReport, REPORT_FILE } from "./report.js";
import { requirementOf } from "./requirement.js";
import { fail, type FolderVerdict, judgeFolder } from "./verdict.js";

export function runCovgate(baseRef = process.env.COVERAGE_BASE): void {
  const config = parseConfig(
    readRequired(CONFIG_FILE, "add one that sets min_coverage"),
  );
  const report = parseReport(
    readRequired(REPORT_FILE, "run the tests with an lcov coverage reporter"),
  );
  const folders = collectFolders(listTrackedFiles(), report);
  write(`Checking folder coverage (minimum: ${config.minCoverage}%)...`);
  const verdicts = [
    ...folders.map((folder) => judge(folder, config)),
    ...judgeStaleEntries(config, folders),
    ...(baseRef ? judgeAgainstBase(config, baseRef) : []),
  ];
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

function judge(folder: Folder, config: CovgateConfig): FolderVerdict {
  const { name } = folder;
  const covgateText = readIfPresent(join(name, ".covgate"));
  const requirement = requirementOf(name, config, covgateText);
  return { name, ...judgeFolder(folder, requirement, config.minCoverage) };
}

function judgeStaleEntries(
  config: CovgateConfig,
  folders: Folder[],
): FolderVerdict[] {
  const names = new Set(folders.map(({ name }) => name));
  const entries = [...config.exempt.keys(), ...config.belowMin.keys()];
  return entries
    .filter((name) => !names.has(name))
    .map((name) => ({
      name,
      ...fail(`no source files; remove it from ${CONFIG_FILE}`),
    }));
}

function write(message: string): void {
  process.stdout.write(`${message}\n`);
}
