import { spawnSync } from "node:child_process";

import { CovgateError } from "./errors.js";

export function listTrackedFiles(): string[] {
  const result = spawnSync("git", ["ls-files", "-z"], {
    encoding: "utf8",
    maxBuffer: Infinity,
  });
  if (result.status !== 0) {
    const reason = result.error?.message ?? result.stderr.trim();
    throw new CovgateError(`git ls-files failed: ${reason}`);
  }
  return result.stdout.split("\0").filter((path) => path !== "");
}
