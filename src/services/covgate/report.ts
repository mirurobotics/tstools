import { relative, sep } from "node:path";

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
      covered: Number(recordField(record, "LH")),
      total: Number(recordField(record, "LF")),
    }));
}

function recordField(record: string, name: string): string {
  return new RegExp(`^${name}:(.*)$`, "m").exec(record)?.[1] ?? "";
}
