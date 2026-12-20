import { runEslint, runPrettier, runTsc } from "./external.js";

export class LintError extends Error {}

export interface LintOptions {
  readonly paths: readonly string[];
  readonly fix: boolean;
}

export function runLint(opts: LintOptions): void {
  const steps = [
    { name: "eslint", run: () => runEslint(opts) },
    { name: "prettier", run: () => runPrettier(opts) },
    { name: "tsc", run: () => runTsc() },
  ];
  const failures: string[] = [];
  for (const step of steps) {
    write(`Running ${step.name}...`);
    if (!step.run()) {
      failures.push(step.name);
    }
  }
  if (failures.length > 0) {
    throw new LintError(`lint failed: ${failures.join(", ")}`);
  }
  write("Lint complete");
}

function write(message: string): void {
  process.stdout.write(`${message}\n`);
}
