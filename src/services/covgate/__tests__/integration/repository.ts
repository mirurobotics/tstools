import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const CONFIG = JSON.stringify({ min_coverage: 80 });

export function trackFiles(
  percents: Record<string, number>,
  overrides: Record<string, string> = {},
): void {
  writeFiles({
    "tstools.json": CONFIG,
    "coverage/lcov.info": lcov(percents),
    ...Object.fromEntries(Object.keys(percents).map((path) => [path, ""])),
    ...overrides,
  });
  execFileSync("git", ["init", "--quiet"]);
  execFileSync("git", ["add", "--all"]);
}

export function commitTracked(): void {
  const author = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
  execFileSync("git", [...author, "commit", "--quiet", "--message=base"]);
}

export function writeFiles(files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}

function lcov(percents: Record<string, number>): string {
  return Object.entries(percents)
    .map(([path, hit]) => `SF:${path}\nLF:100\nLH:${hit}\nend_of_record\n`)
    .join("");
}
