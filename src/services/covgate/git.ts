import { spawnSync } from "node:child_process";

import { CovgateError } from "./errors.js";

export function listTrackedFiles(): string[] {
  return listPaths(["ls-files", "-z"]);
}

export function readFileAt(ref: string, path: string): string | undefined {
  const [tracked] = listPaths(["ls-tree", "--name-only", "-z", ref, path]);
  return tracked === undefined ? undefined : git(["show", `${ref}:./${path}`]);
}

function listPaths(args: string[]): string[] {
  return git(args)
    .split("\0")
    .filter((path) => path !== "");
}

function git(args: string[]): string {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: Infinity,
  });
  if (result.status !== 0) {
    const reason = result.error?.message ?? result.stderr.trim();
    throw new CovgateError(`git ${args[0]} failed: ${reason}`);
  }
  return result.stdout;
}
