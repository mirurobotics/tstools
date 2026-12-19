import { parseArgs } from "node:util";

import {
  LintError,
  runLint,
  type LintOptions,
} from "../services/lint/lint.js";

class UsageError extends Error {}

export function runLintCommand(argv: string[]): number {
  try {
    runLint(parseLintOptions(argv));
    return 0;
  } catch (err) {
    if (!(err instanceof LintError || err instanceof UsageError)) {
      throw err;
    }
    process.stderr.write(`${err.message}\n`);
    return err instanceof UsageError ? 2 : 1;
  }
}

function parseLintOptions(argv: string[]): LintOptions {
  const { values } = parseFlags(argv);
  return { paths: parsePaths(values.paths), fix: values.fix };
}

function parseFlags(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      options: {
        paths: { type: "string", default: "." },
        fix: { type: "boolean", default: true },
      },
      allowNegative: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new UsageError(message, { cause: err });
  }
}

function parsePaths(raw: string): string[] {
  const paths = raw
    .split(",")
    .map((path) => path.trim())
    .filter((path) => path !== "");
  if (paths.length === 0) {
    throw new UsageError("--paths: expected at least one path");
  }
  return paths;
}
