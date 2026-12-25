import { describe, expect, it } from "vitest";

import { collectFolders } from "./folders.js";

describe("collectFolders", () => {
  it("should total each folder's direct files", () => {
    const report = [
      { path: "main.js", covered: 1, total: 2 },
      { path: "src/a.ts", covered: 3, total: 4 },
      { path: "src/b.ts", covered: 5, total: 10 },
      { path: "src/lib/c.ts", covered: 7, total: 8 },
      { path: "src/.server/d.ts", covered: 2, total: 2 },
      { path: "src/types/only.ts", covered: 0, total: 0 },
    ];
    const tracked = report.map(({ path }) => path).reverse();
    expect(collectFolders(tracked, report)).toEqual([
      { name: ".", unreported: [], covered: 1, total: 2 },
      { name: "src", unreported: [], covered: 8, total: 14 },
      { name: "src/.server", unreported: [], covered: 2, total: 2 },
      { name: "src/lib", unreported: [], covered: 7, total: 8 },
      { name: "src/types", unreported: [], covered: 0, total: 0 },
    ]);
  });

  it.each([
    "src/main.test.ts",
    "tests/helpers.ts",
    "src/__tests__/helpers.ts",
    "src/.server/a.test.ts",
    "src/types.d.ts",
    "vitest.config.ts",
    "packages/a/vitest.config.cts",
    "vite.config.ts",
    "src/README.md",
  ])("should ignore %s", (path) => {
    const report = [{ path, covered: 1, total: 1 }];
    expect(collectFolders([path], report)).toEqual([]);
  });

  it("should count a vite.config outside the root, which Vitest measures", () => {
    const path = "packages/a/vite.config.ts";
    const report = [{ path, covered: 1, total: 1 }];
    expect(collectFolders([path], report)).toEqual([
      { name: "packages/a", unreported: [], covered: 1, total: 1 },
    ]);
  });

  it("should list unreported files and ignore untracked ones", () => {
    const report = [
      { path: "src/a.ts", covered: 1, total: 2 },
      { path: "build/untracked.ts", covered: 9, total: 9 },
    ];
    expect(collectFolders(["src/a.ts", "src/b.ts"], report)).toEqual([
      { name: "src", unreported: ["src/b.ts"], covered: 1, total: 2 },
    ]);
  });
});
