import { basename, dirname, join } from "node:path/posix";

import { CONFIG_FILE, parseConfig } from "./config.js";
import { readIfPresent, readRequired } from "./files.js";
import { collectFolders, type Folder } from "./folders.js";
import { listTrackedFiles } from "./git.js";
import { parseReport, REPORT_FILE } from "./report.js";
import {
  COVGATE_FILE,
  type Requirement,
  requirementOf,
} from "./requirement.js";

export interface MeasuredFolder extends Folder {
  readonly requirement: Requirement;
}

export interface Measurement {
  readonly minCoverage: number;
  readonly covgateFolders: ReadonlySet<string>;
  readonly folders: MeasuredFolder[];
}

export function measureFolders(): Measurement {
  const { minCoverage } = parseConfig(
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
    const requirement = requirementOf(minCoverage, covgateText);
    return { ...folder, requirement };
  });
  return { minCoverage, covgateFolders, folders };
}

function findCovgateFolders(trackedFiles: string[]): Set<string> {
  const covgates = trackedFiles.filter(
    (path) => basename(path) === COVGATE_FILE,
  );
  return new Set(covgates.map((path) => dirname(path)));
}
