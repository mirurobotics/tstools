import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { CODE_EXTENSIONS } from "../../extensions.js";
import type { LintOptions } from "./lint.js";

const ESLINT_CONFIG = join(
  dirname(fileURLToPath(import.meta.url)),
  "eslint.config.js",
);
const CODE_GLOB = `**/*.${CODE_EXTENSIONS}`;

export function runEslint(opts: LintOptions): boolean {
  const flags = ["--config", ESLINT_CONFIG, "--max-warnings=0"];
  const args = opts.fix
    ? [...flags, "--fix", ...opts.paths]
    : [...flags, ...opts.paths];
  return runNodeScript(packageFile("eslint", "bin/eslint.js"), args);
}

export function runPrettier(opts: LintOptions): boolean {
  const mode = opts.fix ? "--write" : "--check";
  const args = [mode, "--no-config", ...prettierTargets(opts.paths)];
  return runNodeScript(packageFile("prettier", "bin/prettier.cjs"), args);
}

export function runTsc(): boolean {
  const tsc = join(process.cwd(), "node_modules", ".bin", "tsc");
  return runTool(tsc, ["--noEmit"]);
}

function prettierTargets(paths: string[]): string[] {
  return paths.map((path) =>
    statSync(path, { throwIfNoEntry: false })?.isDirectory()
      ? `${path}/${CODE_GLOB}`
      : path,
  );
}

function packageFile(name: string, file: string): string {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve(`${name}/package.json`)), file);
}

function runNodeScript(script: string, args: string[]): boolean {
  return runTool(process.execPath, [script, ...args]);
}

function runTool(command: string, args: string[]): boolean {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) {
    throw result.error;
  }
  return result.status === 0;
}
