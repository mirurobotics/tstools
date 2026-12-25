import { writeLine } from "../../output.js";
import { readBaseFloors } from "./baseline.js";
import type { CovgateConfig } from "./config.js";
import { CovgateError } from "./errors.js";
import type { Folder } from "./folders.js";
import { type MeasuredFolder, measureFolders } from "./measure.js";
import {
  fail,
  type FolderVerdict,
  judgeFolder,
  type Verdict,
} from "./verdict.js";

export function runCovgate(baseRef?: string): void {
  const { config, covgateFolders, folders } = measureFolders();
  const baseFloors = baseRef
    ? readBaseFloors(config.belowMin, baseRef)
    : new Map<string, number>();
  writeLine(`Checking folder coverage (minimum: ${config.minCoverage}%)...`);
  reportVerdicts([
    ...folders.map((folder) => {
      const floor = baseFloors.get(folder.name) ?? 0;
      return judge(folder, config.minCoverage, floor);
    }),
    ...judgeStaleFolders(config, folders, covgateFolders),
  ]);
}

function judge(
  folder: MeasuredFolder,
  minCoverage: number,
  floor: number,
): FolderVerdict {
  const { name, requirement } = folder;
  const verdict =
    requirement.kind === "belowMin" && requirement.percent < floor
      ? failLowered(requirement.percent, floor)
      : judgeFolder(folder, requirement, minCoverage);
  return { name, ...verdict };
}

function failLowered(percent: number, floor: number): Verdict {
  return fail(
    `.covgate says ${percent}%, but the base commit required ${floor}%; add tests instead`,
  );
}

function judgeStaleFolders(
  config: CovgateConfig,
  folders: Folder[],
  covgateFolders: ReadonlySet<string>,
): FolderVerdict[] {
  const names = new Set(folders.map(({ name }) => name));
  const keys = new Set([
    ...config.exempt.keys(),
    ...config.belowMin,
    ...covgateFolders,
  ]);
  return [...keys]
    .filter((name) => !names.has(name))
    .map((name) => ({
      name,
      ...fail("no source files; remove its minimum or exemption"),
    }));
}

function reportVerdicts(verdicts: FolderVerdict[]): void {
  for (const { name, passed, detail } of verdicts) {
    writeLine(`${passed ? "✅" : "❌"} ${name}: ${detail}`);
  }
  const failures = verdicts.filter(({ passed }) => !passed);
  if (failures.length > 0) {
    const names = failures.map(({ name }) => name).join(", ");
    throw new CovgateError(`covgate failed: ${names}`);
  }
  writeLine("All folders meet their minimum coverage");
}
