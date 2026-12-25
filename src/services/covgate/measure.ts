import { basename, dirname, join } from "node:path/posix";

import { CONFIG_FILE, type CovgateConfig, parseConfig } from "./config.js";
import { readIfPresent, readRequired } from "./files.js";
import { collectFolders, type Folder } from "./folders.js";
import { listTrackedFiles } from "./git.js";
import { parseReport, REPORT_FILE } from "./report.js";
import { type Requirement, requirementOf } from "./requirement.js";

export const COVGATE_FILE = ".covgate";

export interface MeasuredFolder extends Folder {
  readonly requirement: Requirement;
}

export interface Measurement {
  readonly config: CovgateConfig;
  readonly covgateFolders: ReadonlySet<string>;
  readonly folders: MeasuredFolder[];
}

export function measureFolders(): Measurement {
  const config = parseConfig(
    readRequired(CONFIG_FILE, "add one that sets min_coverage"),
  );
  const report = parseReport(
    readRequired(REPORT_FILE, "run the tests with an lcov coverage reporter"),
  );
  const trackedFiles = listTrackedFiles();
  const covgateFolders = findCovgateFolders(trackedFiles);
  const folders = collectFolders(trackedFiles, report).map((folder) => {
    const covgateText = covgateFolders.has(folder.name)
      ? readIfPresent(join(folder.name, COVGATE_FILE))
      : undefined;
    const requirement = requirementOf(folder.name, config, covgateText);
    return { ...folder, requirement };
  });
  return { config, covgateFolders, folders };
}

function findCovgateFolders(trackedFiles: string[]): Set<string> {
  const covgates = trackedFiles.filter(
    (path) => basename(path) === COVGATE_FILE,
  );
  return new Set(covgates.map((path) => dirname(path)));
}
