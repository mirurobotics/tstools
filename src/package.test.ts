import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

interface Manifest {
  bin: Record<string, string>;
  bundleDependencies: string[];
}

interface Tarball {
  files: { path: string }[];
}

const MANIFEST = JSON.parse(readFileSync("package.json", "utf8")) as Manifest;
const PACKED_PATHS: readonly string[] = packedPaths();

function packedPaths(): string[] {
  const output = execFileSync(
    "npm",
    ["pack", "--dry-run", "--json", "--ignore-scripts"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  const [tarball] = JSON.parse(output) as Tarball[];
  return tarball!.files.map((file) => file.path);
}

describe("npm pack", () => {
  it("should include every bin file", () => {
    expect(PACKED_PATHS).toEqual(
      expect.arrayContaining(Object.values(MANIFEST.bin)),
    );
  });

  it("should include every bundled dependency", () => {
    const manifests = MANIFEST.bundleDependencies.map(
      (name) => `node_modules/${name}/package.json`,
    );
    expect(PACKED_PATHS).toEqual(expect.arrayContaining(manifests));
  });
});
