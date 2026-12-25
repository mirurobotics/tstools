import { runCovgate } from "../services/covgate/covgate.js";
import { runCoverageCommand } from "./coverage.js";

export function runCovgateCommand(argv: string[]): number {
  return runCoverageCommand("covgate", argv, () => {
    runCovgate(process.env.COVERAGE_BASE);
  });
}
