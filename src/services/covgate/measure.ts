import { basename, dirname, join, matchesGlob } from "node:path/posix";

import { CONFIG_FILE, parseConfig } from "./config.js";
import { readIfPresent, readRequired } from "./files.js";
import { collectFolders, type Folder, isSourceFile } from "./folders.js";
import { isGenerated } from "./generated.js";
import { listTrackedFiles } from "./git.js";
import { parseReport, REPORT_FILE } from "./report.js";
import {
  COVGATE_FILE,
  type Requirement,
  requirementOf,
} from "./requirement.js";

const OTHER_LANGUAGE_FILES = "**/*.{go,py,rs}";

export interface MeasuredFolder extends Folder {
  readonly requirement: Requirement;
}

export interface Measurement {
  readonly minCoverage: number;
  readonly covgateFolders: ReadonlySet<string>;
  readonly folders: MeasuredFolder[];
}

export function measureFolders(): Measurement {
  const { minCoverage } = parseConfig(readIfPresent(CONFIG_FILE) ?? "{}");
  const report = parseReport(
    readRequired(REPORT_FILE, "run the tests with an lcov coverage reporter"),
  );
  const trackedFiles = listTrackedFiles();
  const writtenFiles = trackedFiles.filter((path) => !isGeneratedSource(path));
  const folders = collectFolders(writtenFiles, report).map((folder) => {
    const covgateText = readIfPresent(join(folder.name, COVGATE_FILE));
    return { ...folder, requirement: requirementOf(minCoverage, covgateText) };
  });
  return {
    minCoverage,
    covgateFolders: findCovgateFolders(trackedFiles),
    folders,
  };
}

function isGeneratedSource(path: string): boolean {
  return isSourceFile(path) && isGenerated(readIfPresent(path) ?? "");
}

function findCovgateFolders(trackedFiles: string[]): Set<string> {
  const covgates = trackedFiles.filter(
    (path) => basename(path) === COVGATE_FILE,
  );
  const otherFiles = trackedFiles.filter((path) =>
    matchesGlob(path, OTHER_LANGUAGE_FILES),
  );
  const otherFolders = new Set(otherFiles.map((path) => dirname(path)));
  const folders = covgates.map((path) => dirname(path));
  return new Set(folders.filter((folder) => !otherFolders.has(folder)));
}
