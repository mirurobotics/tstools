import { existsSync, readFileSync } from "node:fs";

import { CovgateError } from "./errors.js";

export function readRequired(path: string, hint: string): string {
  const text = readIfPresent(path);
  if (text === undefined) {
    throw new CovgateError(`${path} not found; ${hint}`);
  }
  return text;
}

export function readIfPresent(path: string): string | undefined {
  return existsSync(path) ? readFileSync(path, "utf8") : undefined;
}
