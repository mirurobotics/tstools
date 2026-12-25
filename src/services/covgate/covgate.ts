import { writeLine } from "../../output.js";
import { CovgateError } from "./errors.js";
import { type MeasuredFolder, measureFolders } from "./measure.js";
import { fail, type FolderVerdict, judgeFolder } from "./verdict.js";

export function runCovgate(): void {
  const { minCoverage, covgateFolders, folders } = measureFolders();
  writeLine(`Checking folder coverage (minimum: ${minCoverage}%)...`);
  reportVerdicts([
    ...folders.map((folder) => ({
      name: folder.name,
      ...judgeFolder(folder, folder.requirement),
    })),
    ...judgeStaleFolders(folders, covgateFolders),
  ]);
}

function judgeStaleFolders(
  folders: MeasuredFolder[],
  covgateFolders: ReadonlySet<string>,
): FolderVerdict[] {
  const names = new Set(folders.map(({ name }) => name));
  return [...covgateFolders]
    .filter((name) => !names.has(name))
    .map((name) => ({ name, ...fail("no source files; remove its .covgate") }));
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
