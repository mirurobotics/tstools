import { dirname, matchesGlob } from "node:path/posix";

import { CODE_FILES, TEST_FILES } from "../../sourcefiles.js";
import type { FileCoverage } from "./report.js";

const NON_SOURCE_FILES = [
  ...TEST_FILES,
  "**/*.d.{cts,mts,ts}",
  "**/vitest.config.{cjs,cts,js,mjs,mts,ts}",
  "vite.config.{cjs,cts,js,mjs,mts,ts}",
];

export interface Folder {
  readonly name: string;
  readonly unreported: string[];
  readonly covered: number;
  readonly total: number;
}

export function collectFolders(
  trackedFiles: string[],
  report: FileCoverage[],
): Folder[] {
  const sources = trackedFiles.filter(isSourceFile);
  const reported = new Map(report.map((file) => [file.path, file]));
  const names = new Set(sources.map((path) => dirname(path)));
  return [...names].sort().map((name) => {
    const paths = sources.filter((path) => dirname(path) === name);
    const files = paths.flatMap((path) => reported.get(path) ?? []);
    return {
      name,
      unreported: paths.filter((path) => !reported.has(path)),
      covered: files.reduce((sum, file) => sum + file.covered, 0),
      total: files.reduce((sum, file) => sum + file.total, 0),
    };
  });
}

export function percentOf({ covered, total }: Folder): number {
  return total === 0 ? 0 : Math.floor((covered * 10000) / total) / 100;
}

export function isSourceFile(path: string): boolean {
  const undotted = path.replaceAll(/(^|\/)\.+/g, "$1");
  const isExcluded = NON_SOURCE_FILES.some((glob) =>
    matchesGlob(undotted, glob),
  );
  return matchesGlob(undotted, CODE_FILES) && !isExcluded;
}
