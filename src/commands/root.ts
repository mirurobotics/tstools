import { runCovgateCommand } from "./covgate.js";
import { runLintCommand } from "./lint.js";

const USAGE = `usage: tstools <command> [options]

A collection of JavaScript and TypeScript development tools for Miru projects.

commands:
  covgate  Check each folder's test coverage against its minimum
  lint     Run all JavaScript and TypeScript linters
`;

export function run(argv: string[]): number {
  const [command, ...args] = argv;
  if (command === "covgate") {
    return runCovgateCommand(args);
  }
  if (command === "lint") {
    return runLintCommand(args);
  }
  process.stderr.write(USAGE);
  return 2;
}
