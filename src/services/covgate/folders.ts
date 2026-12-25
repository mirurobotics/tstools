import { dirname, extname, join } from "node:path/posix";

import { CODE_EXTENSIONS } from "../../extensions.js";
import { readIfPresent } from "./files.js";
import type { FileCoverage } from "./report.js";

const EXTENSIONS = new Set(CODE_EXTENSIONS.slice(1, -1).split(","));
const TEST_FILE = /\.(test|spec)\.[^/]*$|(^|\/)__tests__\//;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;

export interface Folder {
  readonly name: string;
  readonly raisedMinimum: number | undefined;
  readonly unreported: string[];
  readonly covered: number;
  readonly total: number;
}

export function collectFolders(
  trackedFiles: string[],
  report: FileCoverage[],
): Folder[] {
  const measured = report.filter(({ path }) => !TEST_FILE.test(path));
  const reported = new Set(measured.map(({ path }) => path));
  const sources = trackedFiles.filter(isSourceFile);
  const unreported = sources.filter((path) => !reported.has(path));
  const names = new Set([...sources, ...reported].map((path) => dirname(path)));
  return [...names].sort().map((name) => {
    const files = measured.filter(({ path }) => dirname(path) === name);
    return {
      name,
      raisedMinimum: readRaisedMinimum(name),
      unreported: unreported.filter((path) => dirname(path) === name),
      covered: files.reduce((sum, file) => sum + file.covered, 0),
      total: files.reduce((sum, file) => sum + file.total, 0),
    };
  });
}

function isSourceFile(path: string): boolean {
  if (TEST_FILE.test(path) || DECLARATION_FILE.test(path)) {
    return false;
  }
  return EXTENSIONS.has(extname(path).slice(1));
}

function readRaisedMinimum(folder: string): number | undefined {
  const text = readIfPresent(join(folder, ".covgate"));
  return text === undefined ? undefined : Number(text.split("\n", 1)[0]);
}
