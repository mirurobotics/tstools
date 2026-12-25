import { relative, sep } from "node:path";

import { CovgateError } from "./errors.js";

export const REPORT_FILE = "coverage/lcov.info";

export interface FileCoverage {
  readonly path: string;
  readonly covered: number;
  readonly total: number;
}

export function parseReport(text: string): FileCoverage[] {
  const records = text.split(/^end_of_record$/m);
  return records
    .filter((record) => recordField(record, "SF") !== "")
    .map((record) => ({
      path: relative("", recordField(record, "SF")).split(sep).join("/"),
      covered: lineCount(record, "LH"),
      total: lineCount(record, "LF"),
    }));
}

function lineCount(record: string, name: string): number {
  const count = recordField(record, name);
  if (!/^\d+$/.test(count)) {
    const path = recordField(record, "SF");
    throw new CovgateError(`${REPORT_FILE}: ${path} needs a ${name} line count`);
  }
  return Number(count);
}

function recordField(record: string, name: string): string {
  return new RegExp(`^${name}:(.*)$`, "m").exec(record)?.[1] ?? "";
}
