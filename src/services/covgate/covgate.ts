import { join } from "node:path/posix";

import { CONFIG_FILE, type CovgateConfig, parseConfig } from "./config.js";
import { CovgateError } from "./errors.js";
import { readIfPresent, readRequired } from "./files.js";
import { collectFolders, type Folder } from "./folders.js";
import { listTrackedFiles } from "./git.js";
import { parseReport, REPORT_FILE } from "./report.js";
import { requirementOf } from "./requirement.js";
import { judgeFolder, type Verdict } from "./verdict.js";

export function runCovgate(): void {
  const config = parseConfig(
    readRequired(CONFIG_FILE, "add one that sets min_coverage"),
  );
  const report = parseReport(
    readRequired(REPORT_FILE, "run the tests with an lcov coverage reporter"),
  );
  const folders = collectFolders(listTrackedFiles(), report);
  write(`Checking folder coverage (minimum: ${config.minCoverage}%)...`);
  const failures: string[] = [];
  for (const folder of folders) {
    const { passed, detail } = judge(folder, config);
    write(`${passed ? "✅" : "❌"} ${folder.name}: ${detail}`);
    if (!passed) {
      failures.push(folder.name);
    }
  }
  for (const name of staleEntries(config, folders)) {
    write(`❌ ${name}: no source files; remove it from ${CONFIG_FILE}`);
    failures.push(name);
  }
  if (failures.length > 0) {
    throw new CovgateError(`covgate failed: ${failures.join(", ")}`);
  }
  write("All folders meet their minimum coverage");
}

function judge(folder: Folder, config: CovgateConfig): Verdict {
  const covgateText = readIfPresent(join(folder.name, ".covgate"));
  const requirement = requirementOf(folder.name, config, covgateText);
  return judgeFolder(folder, requirement, config.minCoverage);
}

function staleEntries(config: CovgateConfig, folders: Folder[]): string[] {
  const names = new Set(folders.map(({ name }) => name));
  const entries = [...config.exempt.keys(), ...config.belowMin.keys()];
  return entries.filter((name) => !names.has(name));
}

function write(message: string): void {
  process.stdout.write(`${message}\n`);
}
